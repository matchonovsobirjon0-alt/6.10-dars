const express = require("express");
const mongoose = require("mongoose");

const app = express();
app.use(express.json());

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  age: { type: Number, required: true, min: 0 },
});

const bookSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  price: { type: Number, required: true, min: 0 },
  inStock: { type: Number, required: true, min: 0, default: 0 },
});

const orderSchema = new mongoose.Schema({
  book_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Book",
    required: true,
  },
  user_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  total_price: { type: Number, required: true, min: 0 },
});

const User = mongoose.model("User", userSchema);
const Book = mongoose.model("Book", bookSchema);
const Order = mongoose.model("Order", orderSchema);

async function register(req, res) {
  const user = await User.create({
    name: req.body.name,
    age: req.body.age,
  });

  res.status(201).json(user);
}

async function addBook(req, res) {
  const book = await Book.create({
    title: req.body.title,
    price: req.body.price,
    inStock: req.body.inStock,
  });

  res.status(201).json(book);
}

async function getBooks(req, res) {
  const books = await Book.find();
  res.json(books);
}

async function getOneBook(req, res) {
  const book = await Book.findById(req.params.id);
  if (!book) {
    return res.status(404).json({ message: "Kitob topilmadi" });
  }

  res.json(book);
}

async function updateBook(req, res) {
  const book = await Book.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
    strict: "throw",
  });
  if (!book) {
    return res.status(404).json({ message: "Kitob topilmadi" });
  }

  res.json(book);
}

async function deleteBook(req, res) {
  const book = await Book.findByIdAndDelete(req.params.id);
  if (!book) {
    return res.status(404).json({ message: "Kitob topilmadi" });
  }

  res.json({ message: "Kitob o‘chirildi", book });
}

async function addOrder(req, res) {
  const user = await User.findById(req.body.user_id);
  if (!user) {
    return res.status(404).json({ message: "Foydalanuvchi topilmadi" });
  }

  const book = await Book.findOneAndUpdate(
    { _id: req.body.book_id, inStock: { $gt: 0 } },
    { $inc: { inStock: -1 } },
    { new: true },
  );
  if (!book) {
    const existingBook = await Book.exists({ _id: req.body.book_id });
    return res.status(existingBook ? 409 : 404).json({
      message: existingBook ? "Kitob zaxirada qolmagan" : "Kitob topilmadi",
    });
  }

  try {
    const order = await Order.create({
      book_id: book._id,
      user_id: user._id,
      total_price: book.price,
    });
    res.status(201).json(order);
  } catch (error) {
    await Book.updateOne({ _id: book._id }, { $inc: { inStock: 1 } });
    throw error;
  }
}

async function removeOrder(req, res) {
  const order = await Order.findByIdAndDelete(req.params.id);
  if (!order) {
    return res.status(404).json({ message: "Buyurtma topilmadi" });
  }

  await Book.updateOne({ _id: order.book_id }, { $inc: { inStock: 1 } });
  res.json({ message: "Buyurtma o‘chirildi", order });
}

app.post("/users/register", register);

app.post("/books", addBook);
app.get("/books", getBooks);
app.get("/books/:id", getOneBook);
app.patch("/books/:id", updateBook);
app.delete("/books/:id", deleteBook);

app.post("/orders", addOrder);
app.delete("/orders/:id", removeOrder);

app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  if (err.name === "ValidationError" || err.name === "CastError") {
    return res.status(400).json({ message: err.message });
  }

  if (err.name === "StrictModeError") {
    return res.status(400).json({ message: err.message });
  }

  console.error(err);
  res.status(500).json({ message: "Serverda xatolik yuz berdi" });
});

const mongoUri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/library";
const port = process.env.PORT || 3000;

mongoose
  .connect(mongoUri)
  .then(() => {
    app.listen(port, () => {
      console.log(`Server http://localhost:${port} manzilda ishga tushdi`);
    });
  })
  .catch((error) => {
    console.error("MongoDBga ulanishda xatolik:", error);
    process.exitCode = 1;
  });