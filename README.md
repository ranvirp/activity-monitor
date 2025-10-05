# Activity Monitoring System

A comprehensive web application for monitoring activities and subactivities with role-based access control, file uploads, and metrics tracking.

## Features

- **Authentication & Authorization**: Secure login with role-based access control
- **Activity Management**: Create, update, and track activities and subactivities
- **File Uploads**: Attach files to activities with size and type validation
- **Metrics Tracking**: Define and monitor custom metrics for activities
- **Dashboard**: Overview of pending activities and system status
- **Admin Panel**: User management and role assignment
- **Responsive Design**: Modern UI that works on all devices

## Technology Stack

- **Backend**: Node.js with Express.js
- **Database**: SQLite3
- **Frontend**: Vanilla JavaScript with Bootstrap 5
- **Authentication**: JWT tokens
- **File Upload**: Multer middleware
- **Security**: Helmet, CORS, Rate limiting

## Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd monitoring-app
```

2. Install dependencies:
```bash
npm install
```

3. Create environment file:
```bash
cp config.js .env
# Edit .env with your configuration
```

4. Start the development server:
```bash
npm run dev
```

5. Open your browser and navigate to `http://localhost:3000`

## Browser Compatibility

### Supported Browsers
- **Chrome**: 60+ (Recommended)
- **Firefox**: 55+ (Full support)
- **Safari**: 12+ (Full support)
- **Edge**: 79+ (Full support)

### Browser-Specific Notes

#### Firefox
- Full compatibility with all features
- Form styling optimized for Firefox
- CORS and fetch API fully supported

#### Safari
- **HTTPS Issue Fix**: Use `http://127.0.0.1:3000` instead of `localhost` to avoid Safari's automatic HTTPS redirect
- All features work correctly with HTTP
- localStorage and sessionStorage fully supported

#### Chrome/Edge
- Full compatibility with all features
- Best performance and experience

### Development Server Options

For different browser compatibility needs:

```bash
# Full-featured server (recommended)
npm run dev

# Simple static server (for Safari HTTPS issues)
npm run dev-simple
```

### Troubleshooting

#### Safari HTTPS Issues
If Safari automatically redirects to HTTPS and shows security warnings:
1. Use `http://127.0.0.1:3000` instead of `localhost`
2. Or use the simple dev server: `npm run dev-simple`

#### Firefox Form Issues
If forms don't display correctly:
1. Clear browser cache
2. Disable any ad blockers
3. Check browser console for errors

#### General Browser Issues
1. Clear browser cache and cookies
2. Disable browser extensions temporarily
3. Check browser console for JavaScript errors
4. Ensure JavaScript is enabled

## Default Credentials

- **Admin**: username: `admin`, password: `admin123`

## API Endpoints

### Authentication
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - User registration

### Activities
- `GET /api/activities` - Get all activities
- `POST /api/activities` - Create new activity
- `PUT /api/activities/:id` - Update activity
- `GET /api/activities/:id/subactivities` - Get subactivities
- `POST /api/activities/:id/subactivities` - Create subactivity

### Files
- `POST /api/activities/:id/files` - Upload file
- `GET /api/activities/:id/files` - Get activity files

### Metrics
- `GET /api/activities/:id/metrics` - Get activity metrics
- `POST /api/activities/:id/metrics` - Add metric

### Dashboard
- `GET /api/dashboard/pending` - Get pending activities

### Admin
- `GET /api/admin/users` - Get all users
- `PUT /api/admin/users/:id` - Update user

## Database Schema

The application uses SQLite with the following tables:
- `users` - User accounts and roles
- `activities` - Main activities
- `subactivities` - Sub-activities linked to main activities
- `files` - File attachments
- `metrics` - Custom metrics for activities
- `user_permissions` - Role-based permissions

## Deployment on Oracle Cloud

### Prerequisites
1. Oracle Cloud Infrastructure account
2. Compute instance with Node.js installed
3. Domain name (optional)

### Deployment Steps

1. **Prepare the application**:
```bash
npm run build
```

2. **Upload to Oracle Cloud**:
```bash
# Upload the entire project folder to your Oracle Cloud instance
scp -r . user@your-oracle-instance:/home/user/monitoring-app
```

3. **Install dependencies on the server**:
```bash
cd /home/user/monitoring-app
npm install --production
```

4. **Set up environment variables**:
```bash
export NODE_ENV=production
export PORT=3000
export JWT_SECRET=your-production-jwt-secret
export SESSION_SECRET=your-production-session-secret
```

5. **Install PM2 for process management**:
```bash
npm install -g pm2
```

6. **Start the application**:
```bash
pm2 start server.js --name "monitoring-app"
pm2 save
pm2 startup
```

7. **Configure Nginx (optional)**:
```nginx
server {
    listen 80;
    server_name your-domain.com;
    
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

## Security Considerations

1. **Change default credentials** immediately after deployment
2. **Use strong JWT secrets** in production
3. **Enable HTTPS** for secure communication
4. **Regular backups** of the SQLite database
5. **Monitor logs** for suspicious activity
6. **Update dependencies** regularly

## File Structure

```
monitoring-app/
├── public/
│   ├── index.html          # Main HTML file
│   ├── styles.css          # Custom CSS
│   └── app.js             # Frontend JavaScript
├── uploads/               # File upload directory
├── server.js             # Main server file
├── package.json          # Dependencies
├── webpack.config.js     # Webpack configuration
└── README.md            # This file
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

MIT License - see LICENSE file for details

## Support

For issues and questions, please create an issue in the repository or contact the development team.
