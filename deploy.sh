#!/bin/bash

# Oracle Cloud Deployment Script for Monitoring App

echo "Starting deployment to Oracle Cloud..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "Node.js is not installed. Installing Node.js..."
    curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
    sudo apt-get install -y nodejs
fi

# Check if PM2 is installed
if ! command -v pm2 &> /dev/null; then
    echo "Installing PM2..."
    sudo npm install -g pm2
fi

# Create application directory
sudo mkdir -p /opt/monitoring-app
sudo chown $USER:$USER /opt/monitoring-app

# Copy application files
echo "Copying application files..."
cp -r . /opt/monitoring-app/

# Navigate to application directory
cd /opt/monitoring-app

# Install dependencies
echo "Installing dependencies..."
npm install --production

# Create uploads directory
mkdir -p uploads
chmod 755 uploads

# Set up environment variables
echo "Setting up environment variables..."
cat > .env << EOF
NODE_ENV=production
PORT=3000
JWT_SECRET=$(openssl rand -base64 32)
SESSION_SECRET=$(openssl rand -base64 32)
FRONTEND_URL=http://$(curl -s ifconfig.me)
EOF

# Create systemd service file
echo "Creating systemd service..."
sudo tee /etc/systemd/system/monitoring-app.service > /dev/null << EOF
[Unit]
Description=Monitoring App
After=network.target

[Service]
Type=simple
User=$USER
WorkingDirectory=/opt/monitoring-app
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=10
Environment=NODE_ENV=production
Environment=PORT=3000

[Install]
WantedBy=multi-user.target
EOF

# Reload systemd and start service
sudo systemctl daemon-reload
sudo systemctl enable monitoring-app
sudo systemctl start monitoring-app

# Configure firewall
echo "Configuring firewall..."
sudo ufw allow 3000/tcp
sudo ufw --force enable

# Install and configure Nginx (optional)
read -p "Do you want to install Nginx for reverse proxy? (y/n): " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    sudo apt update
    sudo apt install nginx -y
    
    # Create Nginx configuration
    sudo tee /etc/nginx/sites-available/monitoring-app > /dev/null << EOF
server {
    listen 80;
    server_name _;
    
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
    }
}
EOF
    
    sudo ln -s /etc/nginx/sites-available/monitoring-app /etc/nginx/sites-enabled/
    sudo nginx -t
    sudo systemctl restart nginx
fi

# Check service status
echo "Checking service status..."
sudo systemctl status monitoring-app

echo "Deployment completed!"
echo "Application is running on port 3000"
echo "Access the application at: http://$(curl -s ifconfig.me):3000"
echo "Default admin credentials: admin / admin123"
echo ""
echo "To view logs: sudo journalctl -u monitoring-app -f"
echo "To restart service: sudo systemctl restart monitoring-app"
