import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { imagesDir } from './middlewares/multer.js';
import { notFound, errorHandler } from './middlewares/errorHandler.js';
import rateLimits, { apiLimit } from './middlewares/rateLimit.js';
import userRoutes from './routes/user.js';
import courseRoutes from './routes/course.js';
import teachRoutes from './routes/teach.js';
import learnRoutes from './routes/learn.js';
import recordsRoutes from './routes/records.js';
import classesRoutes from './routes/classes.js';
import workRoutes from './routes/work.js';

// This file only builds the app. Loading .env, connecting to the database and
// listening on a port all happen in index.js, so tests can import this safely.
const app = express();

// The rate limits need the visitor's real IP address. Without a proxy, that is simply
// the address of the connection. Behind a proxy (Nginx, Render, Railway...) every visitor
// would seem to have the proxy's address and share one limit. If you deploy behind one, add:
//   app.set('trust proxy', 1); // the number of proxies in front of this server
// Don't use `true`: then anyone can invent an address with the X-Forwarded-For header.

// Websites that may call this API from a browser. CLIENT_URL can hold several, separated
// by commas. Browsers send the address without a slash at the end, so remove that.
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((url) => url.trim().replace(/\/+$/, ''))
    .filter(Boolean);

// Middleware
app.use(helmet()); // security headers
app.use(cors({
    origin: allowedOrigins,
    // JavaScript in the browser can only read these response headers if we list them.
    // (Request headers, like our own `token`, are all allowed by default.)
    exposedHeaders: ['RateLimit', 'RateLimit-Policy', 'Retry-After'],
}));
app.use('/api', apiLimit);
app.use(express.json({ limit: '100kb' })); // file uploads don't use this, see multer.js
app.use('/api', rateLimits); // after express.json, because some limits need the email

app.get('/', (req, res) => {
    res.send("Server is working");
});

// Public files: course images only. Lecture videos must not be served here. They have
// their own route in routes/learn.js, which asks for a key.
// By default helmet stops other websites from showing our files, and the frontend
// counts as another website, so allow it for the images.
app.use(
    '/uploads/images',
    helmet.crossOriginResourcePolicy({ policy: 'cross-origin' }),
    express.static(imagesDir)
);

// API routes
app.use('/api', userRoutes);
app.use('/api', courseRoutes);
app.use('/api', teachRoutes);
app.use('/api', learnRoutes);
app.use('/api', recordsRoutes);
app.use('/api', classesRoutes);
app.use('/api', workRoutes);

// Keep these last: Express tries everything in order, from top to bottom.
app.use(notFound);
app.use(errorHandler);

export default app;
