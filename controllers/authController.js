const User = require("../models/Users");
const jwt = require("jsonwebtoken");

// Helper to generate a brief, in-memory Access Token
const generateAccessToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_ACCESS_SECRET, {
    expiresIn: "15m",
  });
};

// Helper to generate a long-lived Refresh Token
const generateRefreshToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: "7d",
  });
};
const loginUser = async (req, res) => {
  try {
    const { userName, password } = req.body;

    // 1. Basic validation
    if (!userName || !password) {
      return res.status(400).json({
        status: false,
        message: "Please provide both userName and password",
      });
    }

    // 2. Find user
    const user = await User.findOne({ userName }).select("+password");

    if (!user) {
      return res.status(401).json({
        status: false,
        message: "Invalid credentials",
      });
    }

    // 3. Verify password
    const isMatch = await user.comparePassword(password);

    if (!isMatch) {
      return res.status(401).json({
        status: false,
        message: "Invalid credentials",
      });
    }

    // 4. Generate tokens
    const accessToken = generateAccessToken(user._id);
    const refreshToken = generateRefreshToken(user._id);

    // 5. Set refresh token cookie
    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    // 6. Successful response
    return res.status(200).json({
      status: true,
      message: "Logged in successfully",
      user: {
        id: user._id,
        userName: user.userName,
      },
      accessToken,
    });

  } catch (error) {
    console.error("Login Endpoint Error:", error);

    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};
const registerUser = async (req, res) => {
  try {
    const { userName, password } = req.body;

    if (!userName || !password) {
      return res
        .status(400)
        .json({ message: "Please provide both userName and password" });
    }

    // Check if user already exists
    const userExists = await User.findOne({ userName });
    if (userExists) {
      return res.status(400).json({ message: "Username is already taken" });
    }

    // Create new user (the password will be auto-hashed by the pre-save hook in User.js)
    const newUser = await User.create({ userName, password });

    return res.status(201).json({
      message: "User registered successfully",
      user: {
        id: newUser._id,
        userName: newUser.userName,
      },
    });
  } catch (error) {
    console.error("Registration Endpoint Error:", error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
};

module.exports = { loginUser, registerUser };
