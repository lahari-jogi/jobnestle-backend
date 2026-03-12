// server.js
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

// Check required env variables
const { MONGO_URI, JWT_SECRET, FRONTEND_URL } = process.env;
if (!MONGO_URI) {
  console.error('Error: MONGO_URI is not defined in environment variables!');
  process.exit(1);
}
if (!JWT_SECRET) {
  console.error('Error: JWT_SECRET is not defined in environment variables!');
  process.exit(1);
}

const authRoutes = require('./src/routes/auth');
const userRoutes = require('./src/routes/userRoutes');
const jobRoutes = require('./src/routes/jobRoutes');
const applicationRoutes = require('./src/routes/applicationRoutes');
const recruiterRoutes = require('./src/routes/recruiterRoutes');
const path = require('path');

const app = express();

// Middlewares
app.use(express.json());

// Serve static files from uploads directory
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// CORS configuration
app.use(cors({
  origin: function(origin, callback) {
    // allow requests with no origin (like mobile apps or curl requests)
    if(!origin) return callback(null, true);
    if(allowedOrigins.has(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));


// CORS: build a whitelist from env and defaults
const allowedOrigins = new Set();
// allow a comma-separated list from ALLOWED_ORIGINS env var
if (process.env.ALLOWED_ORIGINS) {
  process.env.ALLOWED_ORIGINS.split(',').map(s => s.trim()).filter(Boolean).forEach(o => allowedOrigins.add(o));
}
// allow FRONTEND_URL if provided
if (FRONTEND_URL) allowedOrigins.add(FRONTEND_URL);
// common local dev hosts
allowedOrigins.add('http://localhost:5173');
allowedOrigins.add('http://127.0.0.1:5173');
// keep legacy production origin
allowedOrigins.add('https://job-nestle.vercel.app');

// Log allowed origins for debugging
console.log('CORS allowed origins:', Array.from(allowedOrigins));

const corsOptions = {
  origin: function (origin, callback) {
    // allow requests with no origin (e.g., curl, server-to-server)
    if (!origin) return callback(null, true);
    // Log incoming origin for debugging
    console.log('CORS request from origin:', origin);
    // allow explicit whitelist
    if (allowedOrigins.has(origin)) return callback(null, true);
    // allow localhost origins in non-production (matches http://localhost:5173, other ports, and 127.0.0.1)
    if (process.env.NODE_ENV !== 'production') {
      try {
        const localhostRegex = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
        if (localhostRegex.test(origin)) return callback(null, true);
      } catch (e) {}
    }
    return callback(new Error(`Origin ${origin} not allowed by CORS`), false);
  },
  credentials: true,
  optionsSuccessStatus: 200,
};

// Apply CORS middleware and handle preflight globally
app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

// Health check endpoint
app.get('/', (req, res) => {
  res.status(200).send('Backend is running');
});

// Defensive headers middleware for content-type normalization (helps audits/tools)
app.use((req, res, next) => {
  // ensure JSON responses include charset
  const _json = res.json;
  res.json = function (body) {
    if (!res.getHeader('Content-Type')) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
    } else if (res.getHeader('Content-Type').startsWith('application/json') && !/charset=/i.test(res.getHeader('Content-Type'))) {
      res.setHeader('Content-Type', res.getHeader('Content-Type') + '; charset=utf-8');
    }
    return _json.call(this, body);
  };

  // for static .css/.js/.jsx being served by the backend (uploads or other), ensure charset and media types
  const url = req.url || '';
  if (url.endsWith('.css')) {
    res.setHeader('Content-Type', 'text/css; charset=utf-8');
  } else if (url.endsWith('.js') || url.endsWith('.jsx')) {
    // serve both .js and .jsx as application/javascript for compatibility
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  }

  next();
});

// Debug endpoint to inspect CORS and configuration
app.get('/health', (req, res) => {
  const origin = req.headers.origin || null;
  res.json({ status: 'ok', originReceived: origin, allowedOrigins: Array.from(allowedOrigins) });
});

// Temporary debug-only route: fetch user by email (non-production only)
if (process.env.NODE_ENV !== 'production') {
  const User = require('./src/models/User');
  app.get('/debug/user', async (req, res) => {
    const email = req.query.email;
    if (!email) return res.status(400).json({ message: 'email query required' });
    try {
      const user = await User.findOne({ email }).select('-password');
      if (!user) return res.status(404).json({ message: 'User not found' });
      res.json({ user });
    } catch (err) {
      console.error('[debug] user error', err);
      res.status(500).json({ message: 'Server error' });
    }
  });
}

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/jobs', jobRoutes);
app.use('/api/applications', applicationRoutes);
app.use('/api/recruiter', recruiterRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err);

  // Handle multer errors
  if (err.name === 'MulterError') {
    return res.status(400).json({
      message: 'File upload error',
      error: err.message
    });
  }

  // Handle validation errors
  if (err.name === 'ValidationError') {
    return res.status(400).json({
      message: 'Validation error',
      error: err.message
    });
  }

  // Default error
  res.status(err.status || 500).json({
    message: err.message || 'Internal server error',
    error: process.env.NODE_ENV !== 'production' ? err : undefined
  });
});

// Port
const PORT = process.env.PORT || 5000;

// Connect to MongoDB and start server
mongoose
  .connect(MONGO_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => {
    console.log('Connected to MongoDB');
    app.listen(PORT, () =>
      console.log(`Server running on port ${PORT} `)
    );
  })
  .catch((err) => {
    console.error('MongoDB connection error:', err.message);
    process.exit(1);
  });
