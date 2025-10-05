const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Security middleware
app.use(helmet({
  contentSecurityPolicy: false, // Disable CSP for local development
  crossOriginEmbedderPolicy: false
}));
app.use(cors({
  origin: ['http://localhost:3000', 'https://localhost:3000', 'http://127.0.0.1:3000', 'https://127.0.0.1:3000'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use(limiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Session configuration
app.use(session({
  secret: process.env.SESSION_SECRET || 'your-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: false, // Set to false for local development
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
    sameSite: 'lax' // Better cross-browser compatibility
  }
}));

// File upload configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = 'uploads/';
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|pdf|doc|docx|xls|xlsx|txt/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Invalid file type'));
    }
  }
});

// Serve static files
app.use(express.static('public'));
app.use('/uploads', express.static('uploads'));

// Database initialization
const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('monitoring.db');

// Initialize database tables
db.serialize(() => {
  // Users table
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT DEFAULT 'user',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT 1
  )`);

  // Activities table
  db.run(`CREATE TABLE IF NOT EXISTS activities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT,
    status TEXT DEFAULT 'pending',
    remarks TEXT,
    deadline DATETIME,
    created_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users (id)
  )`);

  // Subactivities table
  db.run(`CREATE TABLE IF NOT EXISTS subactivities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    activity_id INTEGER NOT NULL,
    parent_subactivity_id INTEGER,
    title TEXT NOT NULL,
    description TEXT,
    status TEXT DEFAULT 'pending',
    remarks TEXT,
    deadline DATETIME,
    created_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (activity_id) REFERENCES activities (id),
    FOREIGN KEY (parent_subactivity_id) REFERENCES subactivities (id),
    FOREIGN KEY (created_by) REFERENCES users (id)
  )`);

  // Files table
  db.run(`CREATE TABLE IF NOT EXISTS files (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    activity_id INTEGER,
    subactivity_id INTEGER,
    filename TEXT NOT NULL,
    original_name TEXT NOT NULL,
    file_path TEXT NOT NULL,
    file_size INTEGER,
    uploaded_by INTEGER,
    uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (activity_id) REFERENCES activities (id),
    FOREIGN KEY (subactivity_id) REFERENCES subactivities (id),
    FOREIGN KEY (uploaded_by) REFERENCES users (id)
  )`);

  // Metrics table
  db.run(`CREATE TABLE IF NOT EXISTS metrics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    activity_id INTEGER,
    subactivity_id INTEGER,
    name TEXT NOT NULL,
    unit TEXT,
    target_value REAL,
    current_value REAL,
    created_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (activity_id) REFERENCES activities (id),
    FOREIGN KEY (subactivity_id) REFERENCES subactivities (id),
    FOREIGN KEY (created_by) REFERENCES users (id)
  )`);

  // User permissions table
  db.run(`CREATE TABLE IF NOT EXISTS user_permissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    activity_id INTEGER,
    subactivity_id INTEGER,
    permission_type TEXT DEFAULT 'read',
    granted_by INTEGER,
    granted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users (id),
    FOREIGN KEY (activity_id) REFERENCES activities (id),
    FOREIGN KEY (subactivity_id) REFERENCES subactivities (id),
    FOREIGN KEY (granted_by) REFERENCES users (id)
  )`);

  // Database migration: Add parent_subactivity_id column if it doesn't exist
  db.get("PRAGMA table_info(subactivities)", (err, row) => {
    if (err) {
      console.error('Error checking table info:', err);
      return;
    }
    
    // Check if parent_subactivity_id column exists
    db.all("PRAGMA table_info(subactivities)", (err, columns) => {
      if (err) {
        console.error('Error getting table columns:', err);
        return;
      }
      
      const hasParentColumn = columns.some(col => col.name === 'parent_subactivity_id');
      
      if (!hasParentColumn) {
        console.log('Adding parent_subactivity_id column to subactivities table...');
        db.run("ALTER TABLE subactivities ADD COLUMN parent_subactivity_id INTEGER", (err) => {
          if (err) {
            console.error('Error adding parent_subactivity_id column:', err);
          } else {
            console.log('Successfully added parent_subactivity_id column');
          }
        });
      }
    });
  });

  // Create default admin user
  const adminPassword = bcrypt.hashSync('admin123', 10);
  db.run(`INSERT OR IGNORE INTO users (username, email, password, role) VALUES (?, ?, ?, ?)`,
    ['admin', 'admin@monitoring.com', adminPassword, 'admin']);
});

// Authentication middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, process.env.JWT_SECRET || 'your-jwt-secret', (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid token' });
    }
    req.user = user;
    next();
  });
};

// Role-based access control
const requireRole = (roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
};

// Helper function to get MIME type
function getMimeType(filename) {
  const ext = path.extname(filename).toLowerCase();
  const mimeTypes = {
    '.pdf': 'application/pdf',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.txt': 'text/plain',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.xls': 'application/vnd.ms-excel',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  };
  return mimeTypes[ext] || 'application/octet-stream';
}

// API Routes

// Authentication routes
app.get('/api/auth/me', authenticateToken, (req, res) => {
  res.json(req.user);
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, email, password, role = 'user' } = req.body;
    
    if (!username || !email || !password) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    
    db.run(
      'INSERT INTO users (username, email, password, role) VALUES (?, ?, ?, ?)',
      [username, email, hashedPassword, role],
      function(err) {
        if (err) {
          if (err.message.includes('UNIQUE constraint failed')) {
            return res.status(400).json({ error: 'Username or email already exists' });
          }
          return res.status(500).json({ error: 'Database error' });
        }
        
        const token = jwt.sign(
          { id: this.lastID, username, role },
          process.env.JWT_SECRET || 'your-jwt-secret',
          { expiresIn: '24h' }
        );
        
        res.json({ token, user: { id: this.lastID, username, email, role } });
      }
    );
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;
  
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  db.get(
    'SELECT * FROM users WHERE username = ? AND is_active = 1',
    [username],
    async (err, user) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      
      if (!user) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      
      const validPassword = await bcrypt.compare(password, user.password);
      if (!validPassword) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      
      const token = jwt.sign(
        { id: user.id, username: user.username, role: user.role },
        process.env.JWT_SECRET || 'your-jwt-secret',
        { expiresIn: '24h' }
      );
      
      res.json({ 
        token, 
        user: { 
          id: user.id, 
          username: user.username, 
          email: user.email, 
          role: user.role 
        } 
      });
    }
  );
});

// File download/viewing endpoint
app.get('/api/files/:id/download', authenticateToken, (req, res) => {
  const fileId = req.params.id;
  
  db.get(
    'SELECT * FROM files WHERE id = ?',
    [fileId],
    (err, file) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      
      if (!file) {
        return res.status(404).json({ error: 'File not found' });
      }
      
      const filePath = path.join(__dirname, file.file_path);
      
      // Check if file exists
      if (!fs.existsSync(filePath)) {
        return res.status(404).json({ error: 'File not found on disk' });
      }
      
      // Set appropriate headers
      res.setHeader('Content-Disposition', `inline; filename="${file.original_name}"`);
      res.setHeader('Content-Type', getMimeType(file.original_name));
      
      // Stream the file
      const fileStream = fs.createReadStream(filePath);
      fileStream.pipe(res);
    }
  );
});

// Activities routes
app.get('/api/activities', authenticateToken, (req, res) => {
  const { status, user_id } = req.query;
  let query = `
    SELECT a.*, u.username as created_by_name,
           COUNT(s.id) as subactivity_count,
           COUNT(f.id) as file_count
    FROM activities a
    LEFT JOIN users u ON a.created_by = u.id
    LEFT JOIN subactivities s ON a.id = s.activity_id
    LEFT JOIN files f ON a.id = f.activity_id
  `;
  
  const params = [];
  const conditions = [];
  
  if (status) {
    conditions.push('a.status = ?');
    params.push(status);
  }
  
  if (user_id) {
    conditions.push('a.created_by = ?');
    params.push(user_id);
  }
  
  if (conditions.length > 0) {
    query += ' WHERE ' + conditions.join(' AND ');
  }
  
  query += ' GROUP BY a.id ORDER BY a.created_at DESC';
  
  db.all(query, params, (err, rows) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    res.json(rows);
  });
});

app.post('/api/activities', authenticateToken, (req, res) => {
  const { title, description, deadline } = req.body;
  
  if (!title) {
    return res.status(400).json({ error: 'Title is required' });
  }
  
  db.run(
    'INSERT INTO activities (title, description, deadline, created_by) VALUES (?, ?, ?, ?)',
    [title, description, deadline, req.user.id],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      res.json({ id: this.lastID, message: 'Activity created successfully' });
    }
  );
});

app.get('/api/activities/:id', authenticateToken, (req, res) => {
  const activityId = req.params.id;
  
  db.get(
    'SELECT a.*, u.username as created_by_name FROM activities a LEFT JOIN users u ON a.created_by = u.id WHERE a.id = ?',
    [activityId],
    (err, row) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      if (!row) {
        return res.status(404).json({ error: 'Activity not found' });
      }
      res.json(row);
    }
  );
});

app.put('/api/activities/:id', authenticateToken, (req, res) => {
  const { title, description, status, remarks, deadline } = req.body;
  const activityId = req.params.id;
  
  db.run(
    'UPDATE activities SET title = ?, description = ?, status = ?, remarks = ?, deadline = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [title, description, status, remarks, deadline, activityId],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      res.json({ message: 'Activity updated successfully' });
    }
  );
});

app.delete('/api/activities/:id', authenticateToken, (req, res) => {
  const activityId = req.params.id;
  
  db.run(
    'DELETE FROM activities WHERE id = ?',
    [activityId],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      res.json({ message: 'Activity deleted successfully' });
    }
  );
});

// Subactivities routes
app.get('/api/activities/:id/subactivities', authenticateToken, (req, res) => {
  const activityId = req.params.id;
  
  db.all(
    `SELECT s.*, u.username as created_by_name,
            COUNT(child.id) as child_count
     FROM subactivities s 
     LEFT JOIN users u ON s.created_by = u.id 
     LEFT JOIN subactivities child ON s.id = child.parent_subactivity_id
     WHERE s.activity_id = ? AND s.parent_subactivity_id IS NULL
     GROUP BY s.id
     ORDER BY s.created_at DESC`,
    [activityId],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      res.json(rows);
    }
  );
});

app.get('/api/subactivities/:id', authenticateToken, (req, res) => {
  const subactivityId = req.params.id;
  
  db.get(
    'SELECT s.*, u.username as created_by_name FROM subactivities s LEFT JOIN users u ON s.created_by = u.id WHERE s.id = ?',
    [subactivityId],
    (err, row) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      if (!row) {
        return res.status(404).json({ error: 'Subactivity not found' });
      }
      res.json(row);
    }
  );
});

app.get('/api/subactivities/:id/children', authenticateToken, (req, res) => {
  const subactivityId = req.params.id;
  
  db.all(
    `SELECT s.*, u.username as created_by_name,
            COUNT(child.id) as child_count
     FROM subactivities s 
     LEFT JOIN users u ON s.created_by = u.id 
     LEFT JOIN subactivities child ON s.id = child.parent_subactivity_id
     WHERE s.parent_subactivity_id = ?
     GROUP BY s.id
     ORDER BY s.created_at DESC`,
    [subactivityId],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      res.json(rows);
    }
  );
});

app.post('/api/activities/:id/subactivities', authenticateToken, (req, res) => {
  const { title, description, deadline, parent_subactivity_id } = req.body;
  const activityId = req.params.id;
  
  if (!title) {
    return res.status(400).json({ error: 'Title is required' });
  }
  
  // Validate activity exists
  db.get('SELECT id FROM activities WHERE id = ?', [activityId], (err, activity) => {
    if (err) {
      console.error('Error checking activity:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    
    if (!activity) {
      return res.status(404).json({ error: 'Activity not found' });
    }
    
    // If parent_subactivity_id is provided, validate it exists
    if (parent_subactivity_id) {
      db.get('SELECT id FROM subactivities WHERE id = ? AND activity_id = ?', 
        [parent_subactivity_id, activityId], (err, parentSub) => {
        if (err) {
          console.error('Error checking parent subactivity:', err);
          return res.status(500).json({ error: 'Database error' });
        }
        
        if (!parentSub) {
          return res.status(400).json({ error: 'Parent subactivity not found' });
        }
        
        // Create subactivity
        db.run(
          'INSERT INTO subactivities (activity_id, parent_subactivity_id, title, description, deadline, created_by) VALUES (?, ?, ?, ?, ?, ?)',
          [activityId, parent_subactivity_id, title, description, deadline, req.user.id],
          function(err) {
            if (err) {
              console.error('Error creating subactivity:', err);
              return res.status(500).json({ error: 'Database error: ' + err.message });
            }
            res.json({ id: this.lastID, message: 'Subactivity created successfully' });
          }
        );
      });
    } else {
      // Create subactivity without parent
      db.run(
        'INSERT INTO subactivities (activity_id, parent_subactivity_id, title, description, deadline, created_by) VALUES (?, ?, ?, ?, ?, ?)',
        [activityId, null, title, description, deadline, req.user.id],
        function(err) {
          if (err) {
            console.error('Error creating subactivity:', err);
            return res.status(500).json({ error: 'Database error: ' + err.message });
          }
          res.json({ id: this.lastID, message: 'Subactivity created successfully' });
        }
      );
    }
  });
});

app.put('/api/subactivities/:id', authenticateToken, (req, res) => {
  const { title, description, status, remarks, deadline } = req.body;
  const subactivityId = req.params.id;
  
  db.run(
    'UPDATE subactivities SET title = ?, description = ?, status = ?, remarks = ?, deadline = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [title, description, status, remarks, deadline, subactivityId],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      res.json({ message: 'Subactivity updated successfully' });
    }
  );
});

app.delete('/api/subactivities/:id', authenticateToken, (req, res) => {
  const subactivityId = req.params.id;
  
  db.run(
    'DELETE FROM subactivities WHERE id = ?',
    [subactivityId],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      res.json({ message: 'Subactivity deleted successfully' });
    }
  );
});

// File upload routes
app.post('/api/activities/:id/files', authenticateToken, upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }
  
  const activityId = req.params.id;
  const { filename, originalname, path: filePath, size } = req.file;
  
  db.run(
    'INSERT INTO files (activity_id, filename, original_name, file_path, file_size, uploaded_by) VALUES (?, ?, ?, ?, ?, ?)',
    [activityId, filename, originalname, filePath, size, req.user.id],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      res.json({ id: this.lastID, message: 'File uploaded successfully' });
    }
  );
});

app.post('/api/subactivities/:id/files', authenticateToken, upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }
  
  const subactivityId = req.params.id;
  const { filename, originalname, path: filePath, size } = req.file;
  
  db.run(
    'INSERT INTO files (subactivity_id, filename, original_name, file_path, file_size, uploaded_by) VALUES (?, ?, ?, ?, ?, ?)',
    [subactivityId, filename, originalname, filePath, size, req.user.id],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      res.json({ id: this.lastID, message: 'File uploaded successfully' });
    }
  );
});

app.get('/api/activities/:id/files', authenticateToken, (req, res) => {
  const activityId = req.params.id;
  
  db.all(
    'SELECT f.*, u.username as uploaded_by_name FROM files f LEFT JOIN users u ON f.uploaded_by = u.id WHERE f.activity_id = ? ORDER BY f.uploaded_at DESC',
    [activityId],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      res.json(rows);
    }
  );
});

app.get('/api/subactivities/:id/files', authenticateToken, (req, res) => {
  const subactivityId = req.params.id;
  
  db.all(
    'SELECT f.*, u.username as uploaded_by_name FROM files f LEFT JOIN users u ON f.uploaded_by = u.id WHERE f.subactivity_id = ? ORDER BY f.uploaded_at DESC',
    [subactivityId],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      res.json(rows);
    }
  );
});

// Metrics routes
app.get('/api/activities/:id/metrics', authenticateToken, (req, res) => {
  const activityId = req.params.id;
  
  db.all(
    'SELECT * FROM metrics WHERE activity_id = ? ORDER BY created_at DESC',
    [activityId],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      res.json(rows);
    }
  );
});

app.get('/api/subactivities/:id/metrics', authenticateToken, (req, res) => {
  const subactivityId = req.params.id;
  
  db.all(
    'SELECT * FROM metrics WHERE subactivity_id = ? ORDER BY created_at DESC',
    [subactivityId],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      res.json(rows);
    }
  );
});

app.get('/api/metrics/:id', authenticateToken, (req, res) => {
  const metricId = req.params.id;
  
  db.get(
    'SELECT * FROM metrics WHERE id = ?',
    [metricId],
    (err, row) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      if (!row) {
        return res.status(404).json({ error: 'Metric not found' });
      }
      res.json(row);
    }
  );
});

app.post('/api/activities/:id/metrics', authenticateToken, (req, res) => {
  const { name, unit, target_value, current_value } = req.body;
  const activityId = req.params.id;
  
  if (!name) {
    return res.status(400).json({ error: 'Metric name is required' });
  }
  
  db.run(
    'INSERT INTO metrics (activity_id, name, unit, target_value, current_value, created_by) VALUES (?, ?, ?, ?, ?, ?)',
    [activityId, name, unit, target_value, current_value, req.user.id],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      res.json({ id: this.lastID, message: 'Metric added successfully' });
    }
  );
});

app.post('/api/subactivities/:id/metrics', authenticateToken, (req, res) => {
  const { name, unit, target_value, current_value } = req.body;
  const subactivityId = req.params.id;
  
  if (!name) {
    return res.status(400).json({ error: 'Metric name is required' });
  }
  
  db.run(
    'INSERT INTO metrics (subactivity_id, name, unit, target_value, current_value, created_by) VALUES (?, ?, ?, ?, ?, ?)',
    [subactivityId, name, unit, target_value, current_value, req.user.id],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      res.json({ id: this.lastID, message: 'Metric added successfully' });
    }
  );
});

app.put('/api/metrics/:id', authenticateToken, (req, res) => {
  const { name, unit, target_value, current_value } = req.body;
  const metricId = req.params.id;
  
  db.run(
    'UPDATE metrics SET name = ?, unit = ?, target_value = ?, current_value = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [name, unit, target_value, current_value, metricId],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      res.json({ message: 'Metric updated successfully' });
    }
  );
});

app.delete('/api/metrics/:id', authenticateToken, (req, res) => {
  const metricId = req.params.id;
  
  db.run(
    'DELETE FROM metrics WHERE id = ?',
    [metricId],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      res.json({ message: 'Metric deleted successfully' });
    }
  );
});

// Dashboard routes
app.get('/api/dashboard/pending', authenticateToken, (req, res) => {
  const query = `
    SELECT a.*, u.username as created_by_name,
           COUNT(s.id) as subactivity_count,
           COUNT(CASE WHEN s.status = 'pending' THEN 1 END) as pending_subactivities
    FROM activities a
    LEFT JOIN users u ON a.created_by = u.id
    LEFT JOIN subactivities s ON a.id = s.activity_id
    WHERE a.status = 'pending' OR s.status = 'pending'
    GROUP BY a.id
    ORDER BY a.deadline ASC, a.created_at DESC
  `;
  
  db.all(query, [], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    res.json(rows);
  });
});

// Tabular report route
app.get('/api/reports/activities', authenticateToken, (req, res) => {
  const query = `
    WITH RECURSIVE activity_hierarchy AS (
      -- Base case: Activities (level 0)
      SELECT 
        a.id,
        a.title,
        a.description,
        a.status,
        a.deadline,
        a.created_at,
        a.updated_at,
        u.username as created_by_name,
        0 as level,
        a.id as activity_id,
        NULL as parent_id,
        NULL as parent_title
      FROM activities a
      LEFT JOIN users u ON a.created_by = u.id
      
      UNION ALL
      
      -- Recursive case: Subactivities (level 1)
      SELECT 
        s.id,
        s.title,
        s.description,
        s.status,
        s.deadline,
        s.created_at,
        s.updated_at,
        u2.username as created_by_name,
        1 as level,
        s.activity_id,
        NULL as parent_id,
        a2.title as parent_title
      FROM subactivities s
      LEFT JOIN users u2 ON s.created_by = u2.id
      LEFT JOIN activities a2 ON s.activity_id = a2.id
      WHERE s.parent_subactivity_id IS NULL
      
      UNION ALL
      
      -- Recursive case: Sub-subactivities (level 2)
      SELECT 
        s2.id,
        s2.title,
        s2.description,
        s2.status,
        s2.deadline,
        s2.created_at,
        s2.updated_at,
        u3.username as created_by_name,
        2 as level,
        s2.activity_id,
        s2.parent_subactivity_id as parent_id,
        s3.title as parent_title
      FROM subactivities s2
      LEFT JOIN users u3 ON s2.created_by = u3.id
      LEFT JOIN subactivities s3 ON s2.parent_subactivity_id = s3.id
      WHERE s2.parent_subactivity_id IS NOT NULL
    )
    SELECT * FROM activity_hierarchy
    ORDER BY activity_id, level, created_at DESC
  `;
  
  db.all(query, [], (err, rows) => {
    if (err) {
      console.error('Report query error:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    res.json(rows);
  });
});

// Admin routes
app.get('/api/admin/users', authenticateToken, requireRole(['admin']), (req, res) => {
  db.all(
    'SELECT id, username, email, role, created_at, is_active FROM users ORDER BY created_at DESC',
    [],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      res.json(rows);
    }
  );
});

app.put('/api/admin/users/:id', authenticateToken, requireRole(['admin']), (req, res) => {
  const { role, is_active } = req.body;
  const userId = req.params.id;
  
  db.run(
    'UPDATE users SET role = ?, is_active = ? WHERE id = ?',
    [role, is_active, userId],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      res.json({ message: 'User updated successfully' });
    }
  );
});

app.delete('/api/admin/users/:id', authenticateToken, requireRole(['admin']), (req, res) => {
  const userId = req.params.id;
  
  // Don't allow deleting the current user
  if (parseInt(userId) === req.user.id) {
    return res.status(400).json({ error: 'Cannot delete your own account' });
  }
  
  db.run(
    'DELETE FROM users WHERE id = ?',
    [userId],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      res.json({ message: 'User deleted successfully' });
    }
  );
});

// Serve the main application
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Error handling middleware
app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File too large' });
    }
  }
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Access the application at http://localhost:${PORT}`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  db.close((err) => {
    if (err) {
      console.error(err.message);
    }
    console.log('Database connection closed.');
    process.exit(0);
  });
});
