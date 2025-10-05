// Activity Monitoring System - Frontend JavaScript

class MonitoringApp {
    constructor() {
        this.currentUser = null;
        this.token = localStorage.getItem('token');
        this.apiBase = '/api';
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.checkAuth();
    }

    setupEventListeners() {
        // Login form
        document.getElementById('loginForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.login();
        });

        // Registration form
        document.getElementById('registerForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.register();
        });

        // Create activity form
        document.getElementById('createActivityForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.createActivity();
        });

        // Create user form
        document.getElementById('createUserForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.createUser();
        });
    }

    async checkAuth() {
        if (this.token) {
            try {
                const response = await this.apiCall('/auth/me', 'GET');
                if (response && response.ok) {
                    this.currentUser = await response.json();
                    this.showAuthenticatedUI();
                } else {
                    this.logout();
                }
            } catch (error) {
                console.error('Auth check failed:', error);
                this.logout();
            }
        } else {
            this.showLoginUI();
        }
    }

    async login() {
        const username = document.getElementById('username').value;
        const password = document.getElementById('password').value;

        if (!username || !password) {
            this.showAlert('Please enter both username and password', 'danger');
            return;
        }

        try {
            const response = await fetch(`${this.apiBase}/auth/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                credentials: 'include',
                mode: 'cors',
                body: JSON.stringify({ username, password })
            });

            if (response.ok) {
                const data = await response.json();
                this.token = data.token;
                this.currentUser = data.user;
                localStorage.setItem('token', this.token);
                this.showAuthenticatedUI();
                this.showAlert('Login successful!', 'success');
            } else {
                const errorData = await response.json().catch(() => ({ error: 'Login failed' }));
                this.showAlert(errorData.error || 'Login failed', 'danger');
            }
        } catch (error) {
            console.error('Login error:', error);
            this.showAlert('Login failed. Please try again.', 'danger');
        }
    }

    logout() {
        this.token = null;
        this.currentUser = null;
        localStorage.removeItem('token');
        this.showLoginUI();
    }

    showLoginUI() {
        document.getElementById('loginSection').style.display = 'block';
        document.getElementById('dashboardSection').style.display = 'none';
        document.getElementById('activitiesSection').style.display = 'none';
        document.getElementById('adminSection').style.display = 'none';
    }

    showAuthenticatedUI() {
        document.getElementById('loginSection').style.display = 'none';
        document.getElementById('userName').textContent = this.currentUser.username;
        
        // Show/hide admin nav based on role
        if (this.currentUser.role === 'admin') {
            document.getElementById('adminNav').style.display = 'block';
        } else {
            document.getElementById('adminNav').style.display = 'none';
        }

        this.showDashboard();
    }

    async showDashboard() {
        document.getElementById('dashboardSection').style.display = 'block';
        document.getElementById('activitiesSection').style.display = 'none';
        document.getElementById('adminSection').style.display = 'none';

        try {
            // Load dashboard data
            const pendingResponse = await this.apiCall('/dashboard/pending', 'GET');
            const pendingData = await pendingResponse.json();

            this.renderDashboardCards(pendingData);
            this.renderPendingActivities(pendingData);
        } catch (error) {
            console.error('Dashboard error:', error);
            this.showAlert('Failed to load dashboard data', 'danger');
        }
    }

    renderDashboardCards(activities) {
        const cardsContainer = document.getElementById('dashboardCards');
        const totalActivities = activities.length;
        const pendingCount = activities.filter(a => a.status === 'pending').length;
        const overdueCount = activities.filter(a => {
            return a.deadline && new Date(a.deadline) < new Date() && a.status !== 'completed';
        }).length;

        cardsContainer.innerHTML = `
            <div class="col-md-3 mb-3">
                <div class="card dashboard-card">
                    <div class="card-body">
                        <h3>${totalActivities}</h3>
                        <p><i class="fas fa-tasks me-1"></i>Total Activities</p>
                    </div>
                </div>
            </div>
            <div class="col-md-3 mb-3">
                <div class="card dashboard-card warning">
                    <div class="card-body">
                        <h3>${pendingCount}</h3>
                        <p><i class="fas fa-clock me-1"></i>Pending</p>
                    </div>
                </div>
            </div>
            <div class="col-md-3 mb-3">
                <div class="card dashboard-card info">
                    <div class="card-body">
                        <h3>${activities.reduce((sum, a) => sum + (a.subactivity_count || 0), 0)}</h3>
                        <p><i class="fas fa-list me-1"></i>Subactivities</p>
                    </div>
                </div>
            </div>
            <div class="col-md-3 mb-3">
                <div class="card dashboard-card ${overdueCount > 0 ? 'danger' : 'success'}">
                    <div class="card-body">
                        <h3>${overdueCount}</h3>
                        <p><i class="fas fa-exclamation-triangle me-1"></i>Overdue</p>
                    </div>
                </div>
            </div>
        `;
    }

    renderPendingActivities(activities) {
        const container = document.getElementById('pendingActivities');
        
        if (activities.length === 0) {
            container.innerHTML = '<p class="text-muted text-center">No pending activities</p>';
            return;
        }

        container.innerHTML = activities.map(activity => `
            <div class="card activity-card ${activity.status} mb-3" onclick="app.showActivityDetails(${activity.id})">
                <div class="card-body">
                    <div class="row">
                        <div class="col-md-8">
                            <h6 class="card-title">${activity.title}</h6>
                            <p class="card-text text-muted">${activity.description || 'No description'}</p>
                            <small class="text-muted">
                                <i class="fas fa-user me-1"></i>${activity.created_by_name}
                                <span class="mx-2">•</span>
                                <i class="fas fa-calendar me-1"></i>${this.formatDate(activity.deadline)}
                            </small>
                        </div>
                        <div class="col-md-4 text-end">
                            <span class="status-badge status-${activity.status}">${activity.status.replace('_', ' ')}</span>
                            <div class="mt-2">
                                <small class="text-muted">
                                    <i class="fas fa-list me-1"></i>${activity.subactivity_count || 0} subactivities
                                </small>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `).join('');
    }

    async showActivities() {
        document.getElementById('dashboardSection').style.display = 'none';
        document.getElementById('activitiesSection').style.display = 'block';
        document.getElementById('reportsSection').style.display = 'none';
        document.getElementById('adminSection').style.display = 'none';

        await this.loadActivities();
    }

    async showReports() {
        document.getElementById('dashboardSection').style.display = 'none';
        document.getElementById('activitiesSection').style.display = 'none';
        document.getElementById('reportsSection').style.display = 'block';
        document.getElementById('adminSection').style.display = 'none';

        await this.loadReports();
    }

    async loadActivities() {
        try {
            const response = await this.apiCall('/activities', 'GET');
            const activities = await response.json();
            this.renderActivities(activities);
        } catch (error) {
            console.error('Load activities error:', error);
            this.showAlert('Failed to load activities', 'danger');
        }
    }

    renderActivities(activities) {
        const container = document.getElementById('activitiesList');
        
        if (activities.length === 0) {
            container.innerHTML = '<p class="text-muted text-center">No activities found</p>';
            return;
        }

        container.innerHTML = activities.map(activity => `
            <div class="card activity-card ${activity.status} mb-3" onclick="app.showActivityDetails(${activity.id})">
                <div class="card-body">
                    <div class="row">
                        <div class="col-md-8">
                            <h6 class="card-title">${activity.title}</h6>
                            <p class="card-text text-muted">${activity.description || 'No description'}</p>
                            <small class="text-muted">
                                <i class="fas fa-user me-1"></i>${activity.created_by_name}
                                <span class="mx-2">•</span>
                                <i class="fas fa-calendar me-1"></i>${this.formatDate(activity.deadline)}
                                <span class="mx-2">•</span>
                                <i class="fas fa-list me-1"></i>${activity.subactivity_count || 0} subactivities
                                <span class="mx-2">•</span>
                                <i class="fas fa-paperclip me-1"></i>${activity.file_count || 0} files
                            </small>
                        </div>
                        <div class="col-md-4 text-end">
                            <span class="status-badge status-${activity.status}">${activity.status.replace('_', ' ')}</span>
                            <div class="mt-2">
                                <button class="btn btn-sm btn-outline-primary me-1" onclick="event.stopPropagation(); app.editActivity(${activity.id})">
                                    <i class="fas fa-edit"></i>
                                </button>
                                <button class="btn btn-sm btn-outline-danger" onclick="event.stopPropagation(); app.deleteActivity(${activity.id})">
                                    <i class="fas fa-trash"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `).join('');
    }

    showCreateActivityModal() {
        const modal = new bootstrap.Modal(document.getElementById('createActivityModal'));
        modal.show();
    }

    async createActivity() {
        const title = document.getElementById('activityTitle').value;
        const description = document.getElementById('activityDescription').value;
        const deadline = document.getElementById('activityDeadline').value;

        if (!title) {
            this.showAlert('Title is required', 'danger');
            return;
        }

        try {
            const response = await this.apiCall('/activities', 'POST', {
                title,
                description,
                deadline
            });

            if (response.ok) {
                this.showAlert('Activity created successfully', 'success');
                bootstrap.Modal.getInstance(document.getElementById('createActivityModal')).hide();
                document.getElementById('createActivityForm').reset();
                this.loadActivities();
            } else {
                const error = await response.json();
                this.showAlert(error.error || 'Failed to create activity', 'danger');
            }
        } catch (error) {
            console.error('Create activity error:', error);
            this.showAlert('Failed to create activity', 'danger');
        }
    }

    async showActivityDetails(activityId) {
        try {
            const response = await this.apiCall(`/activities/${activityId}`, 'GET');
            const activity = await response.json();
            
            // Load subactivities
            const subactivitiesResponse = await this.apiCall(`/activities/${activityId}/subactivities`, 'GET');
            const subactivities = await subactivitiesResponse.json();
            
            // Load files
            const filesResponse = await this.apiCall(`/activities/${activityId}/files`, 'GET');
            const files = await filesResponse.json();
            
            // Load metrics
            const metricsResponse = await this.apiCall(`/activities/${activityId}/metrics`, 'GET');
            const metrics = await metricsResponse.json();

            this.renderActivityDetails(activity, subactivities, files, metrics);
            
            const modal = new bootstrap.Modal(document.getElementById('activityDetailsModal'));
            modal.show();
        } catch (error) {
            console.error('Load activity details error:', error);
            this.showAlert('Failed to load activity details', 'danger');
        }
    }

    async editActivity(activityId) {
        try {
            const response = await this.apiCall(`/activities/${activityId}`, 'GET');
            const activity = await response.json();
            
            // Populate edit form
            document.getElementById('editActivityId').value = activity.id;
            document.getElementById('editActivityTitle').value = activity.title;
            document.getElementById('editActivityDescription').value = activity.description || '';
            document.getElementById('editActivityStatus').value = activity.status;
            document.getElementById('editActivityRemarks').value = activity.remarks || '';
            
            if (activity.deadline) {
                const deadline = new Date(activity.deadline);
                document.getElementById('editActivityDeadline').value = deadline.toISOString().slice(0, 16);
            }
            
            const modal = new bootstrap.Modal(document.getElementById('editActivityModal'));
            modal.show();
        } catch (error) {
            console.error('Load activity for edit error:', error);
            this.showAlert('Failed to load activity for editing', 'danger');
        }
    }

    async updateActivity() {
        const activityId = document.getElementById('editActivityId').value;
        const title = document.getElementById('editActivityTitle').value;
        const description = document.getElementById('editActivityDescription').value;
        const status = document.getElementById('editActivityStatus').value;
        const remarks = document.getElementById('editActivityRemarks').value;
        const deadline = document.getElementById('editActivityDeadline').value;

        if (!title) {
            this.showAlert('Title is required', 'danger');
            return;
        }

        try {
            const response = await this.apiCall(`/activities/${activityId}`, 'PUT', {
                title,
                description,
                status,
                remarks,
                deadline
            });

            if (response.ok) {
                this.showAlert('Activity updated successfully', 'success');
                bootstrap.Modal.getInstance(document.getElementById('editActivityModal')).hide();
                this.loadActivities();
                this.loadAdminActivities();
            } else {
                const error = await response.json();
                this.showAlert(error.error || 'Failed to update activity', 'danger');
            }
        } catch (error) {
            console.error('Update activity error:', error);
            this.showAlert('Failed to update activity', 'danger');
        }
    }

    async deleteActivity(activityId) {
        if (!confirm('Are you sure you want to delete this activity? This action cannot be undone.')) {
            return;
        }

        try {
            const response = await this.apiCall(`/activities/${activityId}`, 'DELETE');

            if (response.ok) {
                this.showAlert('Activity deleted successfully', 'success');
                this.loadActivities();
                this.loadAdminActivities();
            } else {
                const error = await response.json();
                this.showAlert(error.error || 'Failed to delete activity', 'danger');
            }
        } catch (error) {
            console.error('Delete activity error:', error);
            this.showAlert('Failed to delete activity', 'danger');
        }
    }

    showAddSubactivityModal(activityId, parentSubactivityId = null) {
        document.getElementById('subactivityActivityId').value = activityId;
        document.getElementById('subactivityParentId').value = parentSubactivityId || '';
        document.getElementById('addSubactivityForm').reset();
        
        const modal = new bootstrap.Modal(document.getElementById('addSubactivityModal'));
        modal.show();
    }

    async createSubactivity() {
        const activityId = document.getElementById('subactivityActivityId').value;
        const parentId = document.getElementById('subactivityParentId').value;
        const title = document.getElementById('subactivityTitle').value;
        const description = document.getElementById('subactivityDescription').value;
        const deadline = document.getElementById('subactivityDeadline').value;

        if (!title) {
            this.showAlert('Title is required', 'danger');
            return;
        }

        console.log('Creating subactivity with data:', {
            activityId,
            parentId,
            title,
            description,
            deadline
        });

        try {
            const requestData = {
                title,
                description,
                deadline,
                parent_subactivity_id: parentId || null
            };

            console.log('Request data:', requestData);

            const response = await this.apiCall(`/activities/${activityId}/subactivities`, 'POST', requestData);

            console.log('Response status:', response.status);
            console.log('Response ok:', response.ok);

            if (response.ok) {
                const result = await response.json();
                console.log('Success result:', result);
                this.showAlert('Subactivity created successfully', 'success');
                bootstrap.Modal.getInstance(document.getElementById('addSubactivityModal')).hide();
                this.showActivityDetails(activityId);
            } else {
                const error = await response.json();
                console.error('Error response:', error);
                this.showAlert(error.error || 'Failed to create subactivity', 'danger');
            }
        } catch (error) {
            console.error('Create subactivity error:', error);
            this.showAlert('Failed to create subactivity: ' + error.message, 'danger');
        }
    }

    showFileUploadModal(activityId, subactivityId = null) {
        document.getElementById('uploadActivityId').value = activityId;
        document.getElementById('uploadSubactivityId').value = subactivityId || '';
        document.getElementById('fileUploadForm').reset();
        
        const modal = new bootstrap.Modal(document.getElementById('fileUploadModal'));
        modal.show();
    }

    async uploadFile() {
        const activityId = document.getElementById('uploadActivityId').value;
        const subactivityId = document.getElementById('uploadSubactivityId').value;
        const fileInput = document.getElementById('fileInput');
        
        if (!fileInput.files[0]) {
            this.showAlert('Please select a file', 'danger');
            return;
        }

        const formData = new FormData();
        formData.append('file', fileInput.files[0]);

        try {
            const endpoint = subactivityId ? 
                `/subactivities/${subactivityId}/files` : 
                `/activities/${activityId}/files`;
            
            const response = await fetch(`${this.apiBase}${endpoint}`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.token}`
                },
                body: formData
            });

            if (response.ok) {
                this.showAlert('File uploaded successfully', 'success');
                bootstrap.Modal.getInstance(document.getElementById('fileUploadModal')).hide();
                this.showActivityDetails(activityId);
            } else {
                const error = await response.json();
                this.showAlert(error.error || 'Failed to upload file', 'danger');
            }
        } catch (error) {
            console.error('Upload file error:', error);
            this.showAlert('Failed to upload file', 'danger');
        }
    }

    showAddMetricModal(activityId, subactivityId = null) {
        document.getElementById('metricActivityId').value = activityId;
        document.getElementById('metricSubactivityId').value = subactivityId || '';
        document.getElementById('addMetricForm').reset();
        
        const modal = new bootstrap.Modal(document.getElementById('addMetricModal'));
        modal.show();
    }

    async createMetric() {
        const activityId = document.getElementById('metricActivityId').value;
        const subactivityId = document.getElementById('metricSubactivityId').value;
        const name = document.getElementById('metricName').value;
        const unit = document.getElementById('metricUnit').value;
        const target = document.getElementById('metricTarget').value;
        const current = document.getElementById('metricCurrent').value;

        if (!name) {
            this.showAlert('Metric name is required', 'danger');
            return;
        }

        try {
            const endpoint = subactivityId ? 
                `/subactivities/${subactivityId}/metrics` : 
                `/activities/${activityId}/metrics`;
            
            const response = await this.apiCall(endpoint, 'POST', {
                name,
                unit,
                target_value: target || null,
                current_value: current || null
            });

            if (response.ok) {
                this.showAlert('Metric added successfully', 'success');
                bootstrap.Modal.getInstance(document.getElementById('addMetricModal')).hide();
                this.showActivityDetails(activityId);
            } else {
                const error = await response.json();
                this.showAlert(error.error || 'Failed to add metric', 'danger');
            }
        } catch (error) {
            console.error('Create metric error:', error);
            this.showAlert('Failed to add metric', 'danger');
        }
    }

    async showSubactivityDetails(subactivityId, activityId) {
        try {
            // Get subactivity details
            const subactivityResponse = await this.apiCall(`/subactivities/${subactivityId}`, 'GET');
            const subactivity = await subactivityResponse.json();
            
            // Get child subactivities
            const childrenResponse = await this.apiCall(`/subactivities/${subactivityId}/children`, 'GET');
            const childSubactivities = await childrenResponse.json();
            
            // Get files for this subactivity
            const filesResponse = await this.apiCall(`/subactivities/${subactivityId}/files`, 'GET');
            const files = await filesResponse.json();
            
            // Get metrics for this subactivity
            const metricsResponse = await this.apiCall(`/subactivities/${subactivityId}/metrics`, 'GET');
            const metrics = await metricsResponse.json();

            this.renderSubactivityDetails(subactivity, childSubactivities, files, metrics, activityId);
            
            const modal = new bootstrap.Modal(document.getElementById('subactivityDetailsModal'));
            modal.show();
        } catch (error) {
            console.error('Load subactivity details error:', error);
            this.showAlert('Failed to load subactivity details', 'danger');
        }
    }

    renderSubactivityDetails(subactivity, childSubactivities, files, metrics, activityId) {
        const container = document.getElementById('subactivityDetailsContent');
        
        container.innerHTML = `
            <div class="row">
                <div class="col-md-8">
                    <div class="d-flex justify-content-between align-items-start mb-3">
                        <h4>${subactivity.title}</h4>
                        <div>
                            <button class="btn btn-sm btn-outline-primary me-1" onclick="app.editSubactivity(${subactivity.id})">
                                <i class="fas fa-edit me-1"></i>Edit
                            </button>
                            <button class="btn btn-sm btn-outline-danger" onclick="app.deleteSubactivity(${subactivity.id}, ${activityId})">
                                <i class="fas fa-trash me-1"></i>Delete
                            </button>
                        </div>
                    </div>
                    <p class="text-muted">${subactivity.description || 'No description'}</p>
                    
                    <div class="row mb-3">
                        <div class="col-md-6">
                            <strong>Status:</strong>
                            <span class="status-badge status-${subactivity.status} ms-2">${subactivity.status.replace('_', ' ')}</span>
                        </div>
                        <div class="col-md-6">
                            <strong>Deadline:</strong>
                            <span class="ms-2">${this.formatDate(subactivity.deadline)}</span>
                        </div>
                    </div>
                    
                    ${subactivity.remarks ? `
                        <div class="mb-3">
                            <strong>Remarks:</strong>
                            <p class="text-muted">${subactivity.remarks}</p>
                        </div>
                    ` : ''}
                </div>
                <div class="col-md-4">
                    <div class="card">
                        <div class="card-header d-flex justify-content-between align-items-center">
                            <h6><i class="fas fa-chart-line me-2"></i>Metrics</h6>
                            <button class="btn btn-sm btn-outline-primary" onclick="app.showAddMetricModal(${activityId}, ${subactivity.id})">
                                <i class="fas fa-plus"></i>
                            </button>
                        </div>
                        <div class="card-body">
                            ${metrics.length > 0 ? metrics.map(metric => `
                                <div class="metric-card">
                                    <div class="d-flex justify-content-between align-items-start mb-2">
                                        <h6>${metric.name}</h6>
                                        <div>
                                            <button class="btn btn-sm btn-outline-primary me-1" onclick="app.editMetric(${metric.id}, ${activity.id})" title="Edit Metric">
                                                <i class="fas fa-edit"></i>
                                            </button>
                                            <button class="btn btn-sm btn-outline-danger" onclick="app.deleteMetric(${metric.id}, ${activity.id})" title="Delete Metric">
                                                <i class="fas fa-trash"></i>
                                            </button>
                                        </div>
                                    </div>
                                    <div class="metric-value">${metric.current_value || 0} ${metric.unit || ''}</div>
                                    <div class="metric-target">Target: ${metric.target_value || 'N/A'}</div>
                                </div>
                            `).join('') : '<p class="text-muted">No metrics defined</p>'}
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="row mt-4">
                <div class="col-md-6">
                    <div class="card">
                        <div class="card-header d-flex justify-content-between align-items-center">
                            <h6><i class="fas fa-sitemap me-2"></i>Child Subactivities</h6>
                            <button class="btn btn-sm btn-outline-primary" onclick="app.showAddSubactivityModal(${activityId}, ${subactivity.id})">
                                <i class="fas fa-plus"></i>
                            </button>
                        </div>
                        <div class="card-body">
                            ${childSubactivities.length > 0 ? childSubactivities.map(child => `
                                <div class="d-flex justify-content-between align-items-center mb-2 p-2 border rounded subactivity-item" 
                                     style="cursor: pointer;" 
                                     onclick="app.showSubactivityDetails(${child.id}, ${activityId})"
                                     onmouseover="this.style.backgroundColor='#f8f9fa'" 
                                     onmouseout="this.style.backgroundColor=''">
                                    <div>
                                        <strong>${child.title}</strong>
                                        <br>
                                        <small class="text-muted">${child.description || 'No description'}</small>
                                        <br>
                                        <small class="text-muted">
                                            <i class="fas fa-user me-1"></i>${child.created_by_name}
                                            <span class="mx-2">•</span>
                                            <i class="fas fa-calendar me-1"></i>${this.formatDate(child.deadline)}
                                        </small>
                                    </div>
                                    <div class="text-end">
                                        <span class="status-badge status-${child.status}">${child.status.replace('_', ' ')}</span>
                                        <div class="mt-1">
                                            <button class="btn btn-sm btn-outline-secondary me-1" onclick="event.stopPropagation(); app.showAddSubactivityModal(${activityId}, ${child.id})" title="Add Sub-subactivity">
                                                <i class="fas fa-plus"></i>
                                            </button>
                                            <button class="btn btn-sm btn-outline-primary me-1" onclick="event.stopPropagation(); app.showFileUploadModal(${activityId}, ${child.id})" title="Upload File">
                                                <i class="fas fa-upload"></i>
                                            </button>
                                            <button class="btn btn-sm btn-outline-info" onclick="event.stopPropagation(); app.showAddMetricModal(${activityId}, ${child.id})" title="Add Metric">
                                                <i class="fas fa-chart-line"></i>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            `).join('') : '<p class="text-muted">No child subactivities</p>'}
                        </div>
                    </div>
                </div>
                <div class="col-md-6">
                    <div class="card">
                        <div class="card-header d-flex justify-content-between align-items-center">
                            <h6><i class="fas fa-paperclip me-2"></i>Files</h6>
                            <button class="btn btn-sm btn-outline-primary" onclick="app.showFileUploadModal(${activityId}, ${subactivity.id})">
                                <i class="fas fa-plus"></i>
                            </button>
                        </div>
                        <div class="card-body">
                            ${files.length > 0 ? files.map(file => `
                                <div class="d-flex justify-content-between align-items-center mb-2 p-2 border rounded">
                                    <div>
                                        <a href="#" onclick="app.downloadFile(${file.id}, '${file.original_name}')" class="text-decoration-none">
                                            <span><i class="fas fa-file me-1"></i>${file.original_name}</span>
                                        </a>
                                        <br>
                                        <small class="text-muted">
                                            <i class="fas fa-user me-1"></i>${file.uploaded_by_name}
                                            <span class="mx-2">•</span>
                                            <i class="fas fa-calendar me-1"></i>${this.formatDate(file.uploaded_at)}
                                        </small>
                                    </div>
                                    <small class="text-muted">${this.formatFileSize(file.file_size)}</small>
                                </div>
                            `).join('') : '<p class="text-muted">No files uploaded</p>'}
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    async editSubactivity(subactivityId) {
        // TODO: Implement subactivity editing
        this.showAlert('Subactivity editing will be implemented soon', 'info');
    }

    async deleteSubactivity(subactivityId, activityId) {
        if (!confirm('Are you sure you want to delete this subactivity? This action cannot be undone.')) {
            return;
        }

        try {
            const response = await this.apiCall(`/subactivities/${subactivityId}`, 'DELETE');

            if (response.ok) {
                this.showAlert('Subactivity deleted successfully', 'success');
                bootstrap.Modal.getInstance(document.getElementById('subactivityDetailsModal')).hide();
                this.showActivityDetails(activityId);
            } else {
                const error = await response.json();
                this.showAlert(error.error || 'Failed to delete subactivity', 'danger');
            }
        } catch (error) {
            console.error('Delete subactivity error:', error);
            this.showAlert('Failed to delete subactivity', 'danger');
        }
    }

    async downloadFile(fileId, fileName) {
        try {
            const response = await fetch(`${this.apiBase}/files/${fileId}/download`, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'X-Requested-With': 'XMLHttpRequest'
                },
                credentials: 'include'
            });

            if (response.ok) {
                // Get the blob from the response
                const blob = await response.blob();
                
                // Create a download link
                const url = window.URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = fileName;
                
                // Trigger the download
                document.body.appendChild(link);
                link.click();
                
                // Clean up
                document.body.removeChild(link);
                window.URL.revokeObjectURL(url);
                
                this.showAlert('File downloaded successfully', 'success');
            } else {
                const error = await response.json();
                this.showAlert(error.error || 'Failed to download file', 'danger');
            }
        } catch (error) {
            console.error('Download file error:', error);
            this.showAlert('Failed to download file', 'danger');
        }
    }

    async editMetric(metricId, activityId) {
        try {
            const response = await this.apiCall(`/metrics/${metricId}`, 'GET');
            const metric = await response.json();

            // Populate the edit form
            document.getElementById('editMetricId').value = metric.id;
            document.getElementById('editMetricActivityId').value = activityId;
            document.getElementById('editMetricSubactivityId').value = metric.subactivity_id || '';
            document.getElementById('editMetricName').value = metric.name;
            document.getElementById('editMetricUnit').value = metric.unit || '';
            document.getElementById('editMetricTarget').value = metric.target_value || '';
            document.getElementById('editMetricCurrent').value = metric.current_value || '';

            // Show the modal
            const modal = new bootstrap.Modal(document.getElementById('editMetricModal'));
            modal.show();
        } catch (error) {
            console.error('Load metric error:', error);
            this.showAlert('Failed to load metric details', 'danger');
        }
    }

    async updateMetric() {
        const metricId = document.getElementById('editMetricId').value;
        const activityId = document.getElementById('editMetricActivityId').value;
        const name = document.getElementById('editMetricName').value;
        const unit = document.getElementById('editMetricUnit').value;
        const target = document.getElementById('editMetricTarget').value;
        const current = document.getElementById('editMetricCurrent').value;

        if (!name) {
            this.showAlert('Metric name is required', 'danger');
            return;
        }

        try {
            const response = await this.apiCall(`/metrics/${metricId}`, 'PUT', {
                name,
                unit,
                target_value: target || null,
                current_value: current || null
            });

            if (response.ok) {
                this.showAlert('Metric updated successfully', 'success');
                bootstrap.Modal.getInstance(document.getElementById('editMetricModal')).hide();
                this.showActivityDetails(activityId);
            } else {
                const error = await response.json();
                this.showAlert(error.error || 'Failed to update metric', 'danger');
            }
        } catch (error) {
            console.error('Update metric error:', error);
            this.showAlert('Failed to update metric', 'danger');
        }
    }

    async deleteMetric(metricId, activityId) {
        if (!confirm('Are you sure you want to delete this metric? This action cannot be undone.')) {
            return;
        }

        try {
            const response = await this.apiCall(`/metrics/${metricId}`, 'DELETE');

            if (response.ok) {
                this.showAlert('Metric deleted successfully', 'success');
                this.showActivityDetails(activityId);
            } else {
                const error = await response.json();
                this.showAlert(error.error || 'Failed to delete metric', 'danger');
            }
        } catch (error) {
            console.error('Delete metric error:', error);
            this.showAlert('Failed to delete metric', 'danger');
        }
    }

    renderActivityDetails(activity, subactivities, files, metrics) {
        const container = document.getElementById('activityDetailsContent');
        
        container.innerHTML = `
            <div class="row">
                <div class="col-md-8">
                    <div class="d-flex justify-content-between align-items-start mb-3">
                        <h4>${activity.title}</h4>
                        <div>
                            <button class="btn btn-sm btn-outline-primary me-1" onclick="app.editActivity(${activity.id})">
                                <i class="fas fa-edit me-1"></i>Edit
                            </button>
                            <button class="btn btn-sm btn-outline-danger" onclick="app.deleteActivity(${activity.id})">
                                <i class="fas fa-trash me-1"></i>Delete
                            </button>
                        </div>
                    </div>
                    <p class="text-muted">${activity.description || 'No description'}</p>
                    
                    <div class="row mb-3">
                        <div class="col-md-6">
                            <strong>Status:</strong>
                            <span class="status-badge status-${activity.status} ms-2">${activity.status.replace('_', ' ')}</span>
                        </div>
                        <div class="col-md-6">
                            <strong>Deadline:</strong>
                            <span class="ms-2">${this.formatDate(activity.deadline)}</span>
                        </div>
                    </div>
                    
                    ${activity.remarks ? `
                        <div class="mb-3">
                            <strong>Remarks:</strong>
                            <p class="text-muted">${activity.remarks}</p>
                        </div>
                    ` : ''}
                </div>
                <div class="col-md-4">
                    <div class="card">
                        <div class="card-header d-flex justify-content-between align-items-center">
                            <h6><i class="fas fa-chart-line me-2"></i>Metrics</h6>
                            <button class="btn btn-sm btn-outline-primary" onclick="app.showAddMetricModal(${activity.id})">
                                <i class="fas fa-plus"></i>
                            </button>
                        </div>
                        <div class="card-body">
                            ${metrics.length > 0 ? metrics.map(metric => `
                                <div class="metric-card">
                                    <div class="d-flex justify-content-between align-items-start mb-2">
                                        <h6>${metric.name}</h6>
                                        <div>
                                            <button class="btn btn-sm btn-outline-primary me-1" onclick="app.editMetric(${metric.id}, ${activity.id})" title="Edit Metric">
                                                <i class="fas fa-edit"></i>
                                            </button>
                                            <button class="btn btn-sm btn-outline-danger" onclick="app.deleteMetric(${metric.id}, ${activity.id})" title="Delete Metric">
                                                <i class="fas fa-trash"></i>
                                            </button>
                                        </div>
                                    </div>
                                    <div class="metric-value">${metric.current_value || 0} ${metric.unit || ''}</div>
                                    <div class="metric-target">Target: ${metric.target_value || 'N/A'}</div>
                                </div>
                            `).join('') : '<p class="text-muted">No metrics defined</p>'}
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="row mt-4">
                <div class="col-md-6">
                    <div class="card">
                        <div class="card-header d-flex justify-content-between align-items-center">
                            <h6><i class="fas fa-list me-2"></i>Subactivities</h6>
                            <button class="btn btn-sm btn-outline-primary" onclick="app.showAddSubactivityModal(${activity.id})">
                                <i class="fas fa-plus"></i>
                            </button>
                        </div>
                        <div class="card-body">
                            ${subactivities.length > 0 ? subactivities.map(sub => `
                                <div class="d-flex justify-content-between align-items-center mb-2 p-2 border rounded subactivity-item" 
                                     style="cursor: pointer;" 
                                     onclick="app.showSubactivityDetails(${sub.id}, ${activity.id})"
                                     onmouseover="this.style.backgroundColor='#f8f9fa'" 
                                     onmouseout="this.style.backgroundColor=''">
                                    <div>
                                        <strong>${sub.title}</strong>
                                        <br>
                                        <small class="text-muted">${sub.description || 'No description'}</small>
                                        <br>
                                        <small class="text-muted">
                                            <i class="fas fa-user me-1"></i>${sub.created_by_name}
                                            <span class="mx-2">•</span>
                                            <i class="fas fa-calendar me-1"></i>${this.formatDate(sub.deadline)}
                                            ${sub.child_count > 0 ? `<span class="mx-2">•</span><i class="fas fa-sitemap me-1"></i>${sub.child_count} sub-items` : ''}
                                        </small>
                                    </div>
                                    <div class="text-end">
                                        <span class="status-badge status-${sub.status}">${sub.status.replace('_', ' ')}</span>
                                        <div class="mt-1">
                                            <button class="btn btn-sm btn-outline-secondary me-1" onclick="event.stopPropagation(); app.showAddSubactivityModal(${activity.id}, ${sub.id})" title="Add Sub-subactivity">
                                                <i class="fas fa-plus"></i>
                                            </button>
                                            <button class="btn btn-sm btn-outline-primary me-1" onclick="event.stopPropagation(); app.showFileUploadModal(${activity.id}, ${sub.id})" title="Upload File">
                                                <i class="fas fa-upload"></i>
                                            </button>
                                            <button class="btn btn-sm btn-outline-info" onclick="event.stopPropagation(); app.showAddMetricModal(${activity.id}, ${sub.id})" title="Add Metric">
                                                <i class="fas fa-chart-line"></i>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            `).join('') : '<p class="text-muted">No subactivities</p>'}
                        </div>
                    </div>
                </div>
                <div class="col-md-6">
                    <div class="card">
                        <div class="card-header d-flex justify-content-between align-items-center">
                            <h6><i class="fas fa-paperclip me-2"></i>Files</h6>
                            <button class="btn btn-sm btn-outline-primary" onclick="app.showFileUploadModal(${activity.id})">
                                <i class="fas fa-plus"></i>
                            </button>
                        </div>
                        <div class="card-body">
                            ${files.length > 0 ? files.map(file => `
                                <div class="d-flex justify-content-between align-items-center mb-2 p-2 border rounded">
                                    <div>
                                        <a href="#" onclick="app.downloadFile(${file.id}, '${file.original_name}')" class="text-decoration-none">
                                            <span><i class="fas fa-file me-1"></i>${file.original_name}</span>
                                        </a>
                                        <br>
                                        <small class="text-muted">
                                            <i class="fas fa-user me-1"></i>${file.uploaded_by_name}
                                            <span class="mx-2">•</span>
                                            <i class="fas fa-calendar me-1"></i>${this.formatDate(file.uploaded_at)}
                                        </small>
                                    </div>
                                    <small class="text-muted">${this.formatFileSize(file.file_size)}</small>
                                </div>
                            `).join('') : '<p class="text-muted">No files uploaded</p>'}
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    async showAdmin() {
        document.getElementById('dashboardSection').style.display = 'none';
        document.getElementById('activitiesSection').style.display = 'none';
        document.getElementById('reportsSection').style.display = 'none';
        document.getElementById('adminSection').style.display = 'block';

        await this.loadUsers();
        await this.loadAdminActivities();
        await this.loadSystemStats();
    }

    async loadReports() {
        try {
            const response = await this.apiCall('/reports/activities', 'GET');
            const reports = await response.json();
            this.renderReports(reports);
        } catch (error) {
            console.error('Load reports error:', error);
            this.showAlert('Failed to load reports', 'danger');
        }
    }

    renderReports(reports) {
        const container = document.getElementById('reportsTableBody');
        
        if (reports.length === 0) {
            container.innerHTML = '<tr><td colspan="8" class="text-center text-muted">No activities found</td></tr>';
            return;
        }

        container.innerHTML = reports.map(item => `
            <tr class="level-${item.level}">
                <td>
                    <span class="badge bg-${this.getLevelColor(item.level)}">
                        ${this.getLevelLabel(item.level)}
                    </span>
                </td>
                <td>
                    <div class="d-flex align-items-center">
                        ${this.getLevelIndent(item.level)}
                        <strong>${item.title}</strong>
                    </div>
                </td>
                <td>
                    <span class="text-muted">${item.description || 'No description'}</span>
                </td>
                <td>
                    <span class="status-badge status-${item.status}">${item.status.replace('_', ' ')}</span>
                </td>
                <td>
                    <span class="${this.isOverdue(item.deadline, item.status) ? 'text-danger' : 'text-muted'}">
                        ${this.formatDate(item.deadline)}
                    </span>
                </td>
                <td>
                    <span class="text-muted">${item.created_by_name}</span>
                </td>
                <td>
                    <span class="text-muted">${this.formatDate(item.created_at)}</span>
                </td>
                <td>
                    <span class="text-muted">${this.formatDate(item.updated_at)}</span>
                </td>
            </tr>
        `).join('');
    }

    getLevelColor(level) {
        const colors = ['primary', 'success', 'warning'];
        return colors[level] || 'secondary';
    }

    getLevelLabel(level) {
        const labels = ['Activity', 'Subactivity', 'Sub-subactivity'];
        return labels[level] || 'Unknown';
    }

    getLevelIndent(level) {
        if (level === 0) return '';
        if (level === 1) return '<span class="me-2">↳</span>';
        if (level === 2) return '<span class="me-2">↳↳</span>';
        return '';
    }

    isOverdue(deadline, status) {
        if (!deadline || status === 'completed') return false;
        return new Date(deadline) < new Date();
    }

    filterReport() {
        const statusFilter = document.getElementById('reportStatusFilter').value;
        const levelFilter = document.getElementById('reportLevelFilter').value;
        const searchTerm = document.getElementById('reportSearch').value.toLowerCase();
        
        const rows = document.querySelectorAll('#reportsTableBody tr');
        
        rows.forEach(row => {
            const status = row.querySelector('.status-badge')?.textContent.toLowerCase().replace(' ', '_');
            const level = row.classList.contains('level-0') ? '0' : 
                         row.classList.contains('level-1') ? '1' : 
                         row.classList.contains('level-2') ? '2' : '';
            const title = row.querySelector('td:nth-child(2) strong')?.textContent.toLowerCase() || '';
            const description = row.querySelector('td:nth-child(3)')?.textContent.toLowerCase() || '';
            
            const statusMatch = !statusFilter || status === statusFilter;
            const levelMatch = !levelFilter || level === levelFilter;
            const searchMatch = !searchTerm || title.includes(searchTerm) || description.includes(searchTerm);
            
            row.style.display = (statusMatch && levelMatch && searchMatch) ? '' : 'none';
        });
    }

    async loadUsers() {
        try {
            const response = await this.apiCall('/admin/users', 'GET');
            const users = await response.json();
            this.renderUsers(users);
        } catch (error) {
            console.error('Load users error:', error);
            this.showAlert('Failed to load users', 'danger');
        }
    }

    renderUsers(users) {
        const container = document.getElementById('usersList');
        
        container.innerHTML = `
            <div class="table-responsive">
                <table class="table table-hover">
                    <thead>
                        <tr>
                            <th>Username</th>
                            <th>Email</th>
                            <th>Role</th>
                            <th>Status</th>
                            <th>Created</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${users.map(user => `
                            <tr>
                                <td>${user.username}</td>
                                <td>${user.email}</td>
                                <td>
                                    <span class="badge bg-${user.role === 'admin' ? 'danger' : 'primary'}">
                                        ${user.role}
                                    </span>
                                </td>
                                <td>
                                    <span class="badge bg-${user.is_active ? 'success' : 'secondary'}">
                                        ${user.is_active ? 'Active' : 'Inactive'}
                                    </span>
                                </td>
                                <td>${this.formatDate(user.created_at)}</td>
                                <td>
                                    <button class="btn btn-sm btn-outline-primary me-1" onclick="app.editUser(${user.id})">
                                        <i class="fas fa-edit"></i>
                                    </button>
                                    <button class="btn btn-sm btn-outline-${user.is_active ? 'warning' : 'success'}" 
                                            onclick="app.toggleUserStatus(${user.id}, ${!user.is_active})">
                                        <i class="fas fa-${user.is_active ? 'ban' : 'check'}"></i>
                                    </button>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    showCreateUserModal() {
        const modal = new bootstrap.Modal(document.getElementById('createUserModal'));
        modal.show();
    }

    async register() {
        const username = document.getElementById('regUsername').value;
        const email = document.getElementById('regEmail').value;
        const password = document.getElementById('regPassword').value;
        const confirmPassword = document.getElementById('regConfirmPassword').value;

        if (!username || !email || !password || !confirmPassword) {
            this.showAlert('All fields are required', 'danger');
            return;
        }

        if (password !== confirmPassword) {
            this.showAlert('Passwords do not match', 'danger');
            return;
        }

        if (password.length < 6) {
            this.showAlert('Password must be at least 6 characters long', 'danger');
            return;
        }

        try {
            const response = await fetch(`${this.apiBase}/auth/register`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                credentials: 'include',
                mode: 'cors',
                body: JSON.stringify({ username, email, password, role: 'user' })
            });

            if (response.ok) {
                this.showAlert('Account created successfully! Please login.', 'success');
                const modal = bootstrap.Modal.getInstance(document.getElementById('registerModal'));
                if (modal) modal.hide();
                document.getElementById('registerForm').reset();
            } else {
                const errorData = await response.json().catch(() => ({ error: 'Registration failed' }));
                this.showAlert(errorData.error || 'Registration failed', 'danger');
            }
        } catch (error) {
            console.error('Registration error:', error);
            this.showAlert('Registration failed. Please try again.', 'danger');
        }
    }

    async createUser() {
        const username = document.getElementById('newUsername').value;
        const email = document.getElementById('newEmail').value;
        const password = document.getElementById('newPassword').value;
        const role = document.getElementById('newRole').value;

        if (!username || !email || !password) {
            this.showAlert('All fields are required', 'danger');
            return;
        }

        try {
            const response = await this.apiCall('/auth/register', 'POST', {
                username,
                email,
                password,
                role
            });

            if (response.ok) {
                this.showAlert('User created successfully', 'success');
                bootstrap.Modal.getInstance(document.getElementById('createUserModal')).hide();
                document.getElementById('createUserForm').reset();
                this.loadUsers();
            } else {
                const error = await response.json();
                this.showAlert(error.error || 'Failed to create user', 'danger');
            }
        } catch (error) {
            console.error('Create user error:', error);
            this.showAlert('Failed to create user', 'danger');
        }
    }

    async loadAdminActivities() {
        try {
            const response = await this.apiCall('/activities', 'GET');
            const activities = await response.json();
            this.renderAdminActivities(activities);
            this.populateUserFilter(activities);
        } catch (error) {
            console.error('Load admin activities error:', error);
            this.showAlert('Failed to load activities', 'danger');
        }
    }

    renderAdminActivities(activities) {
        const container = document.getElementById('adminActivitiesList');
        
        if (activities.length === 0) {
            container.innerHTML = '<p class="text-muted text-center">No activities found</p>';
            return;
        }

        container.innerHTML = activities.map(activity => `
            <div class="card activity-card ${activity.status} mb-3" onclick="app.showActivityDetails(${activity.id})">
                <div class="card-body">
                    <div class="row">
                        <div class="col-md-8">
                            <h6 class="card-title">${activity.title}</h6>
                            <p class="card-text text-muted">${activity.description || 'No description'}</p>
                            <small class="text-muted">
                                <i class="fas fa-user me-1"></i>${activity.created_by_name}
                                <span class="mx-2">•</span>
                                <i class="fas fa-calendar me-1"></i>${this.formatDate(activity.deadline)}
                                <span class="mx-2">•</span>
                                <i class="fas fa-list me-1"></i>${activity.subactivity_count || 0} subactivities
                                <span class="mx-2">•</span>
                                <i class="fas fa-paperclip me-1"></i>${activity.file_count || 0} files
                            </small>
                        </div>
                        <div class="col-md-4 text-end">
                            <span class="status-badge status-${activity.status}">${activity.status.replace('_', ' ')}</span>
                            <div class="mt-2">
                                <button class="btn btn-sm btn-outline-primary me-1" onclick="event.stopPropagation(); app.editActivity(${activity.id})">
                                    <i class="fas fa-edit"></i>
                                </button>
                                <button class="btn btn-sm btn-outline-danger" onclick="event.stopPropagation(); app.deleteActivity(${activity.id})">
                                    <i class="fas fa-trash"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `).join('');
    }

    populateUserFilter(activities) {
        const userFilter = document.getElementById('userFilter');
        const uniqueUsers = [...new Set(activities.map(a => a.created_by_name))];
        
        userFilter.innerHTML = '<option value="">All Users</option>' + 
            uniqueUsers.map(user => `<option value="${user}">${user}</option>`).join('');
    }

    async loadSystemStats() {
        try {
            // Load system statistics
            const usersResponse = await this.apiCall('/admin/users', 'GET');
            const users = await usersResponse.json();
            
            const activitiesResponse = await this.apiCall('/activities', 'GET');
            const activities = await activitiesResponse.json();

            this.renderSystemStats(users, activities);
        } catch (error) {
            console.error('Load system stats error:', error);
        }
    }

    renderSystemStats(users, activities) {
        const systemStatsContainer = document.getElementById('systemStats');
        const activityStatsContainer = document.getElementById('activityStats');

        const totalUsers = users.length;
        const activeUsers = users.filter(u => u.is_active).length;
        const adminUsers = users.filter(u => u.role === 'admin').length;

        systemStatsContainer.innerHTML = `
            <div class="row text-center">
                <div class="col-6">
                    <h4 class="text-primary">${totalUsers}</h4>
                    <small class="text-muted">Total Users</small>
                </div>
                <div class="col-6">
                    <h4 class="text-success">${activeUsers}</h4>
                    <small class="text-muted">Active Users</small>
                </div>
            </div>
            <hr>
            <div class="row text-center">
                <div class="col-12">
                    <h4 class="text-danger">${adminUsers}</h4>
                    <small class="text-muted">Admin Users</small>
                </div>
            </div>
        `;

        const statusCounts = activities.reduce((acc, activity) => {
            acc[activity.status] = (acc[activity.status] || 0) + 1;
            return acc;
        }, {});

        activityStatsContainer.innerHTML = `
            <div class="row text-center">
                <div class="col-6">
                    <h4 class="text-warning">${statusCounts.pending || 0}</h4>
                    <small class="text-muted">Pending</small>
                </div>
                <div class="col-6">
                    <h4 class="text-info">${statusCounts.in_progress || 0}</h4>
                    <small class="text-muted">In Progress</small>
                </div>
            </div>
            <hr>
            <div class="row text-center">
                <div class="col-6">
                    <h4 class="text-success">${statusCounts.completed || 0}</h4>
                    <small class="text-muted">Completed</small>
                </div>
                <div class="col-6">
                    <h4 class="text-danger">${statusCounts.cancelled || 0}</h4>
                    <small class="text-muted">Cancelled</small>
                </div>
            </div>
        `;
    }

    // Utility methods
    async apiCall(endpoint, method = 'GET', data = null) {
        const options = {
            method: method,
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.token}`,
                'X-Requested-With': 'XMLHttpRequest'
            },
            credentials: 'include',
            mode: 'cors'
        };

        if (data) {
            options.body = JSON.stringify(data);
        }

        try {
            const response = await fetch(`${this.apiBase}${endpoint}`, options);
            return response;
        } catch (error) {
            console.error('API call failed:', error);
            throw error;
        }
    }

    formatDate(dateString) {
        if (!dateString) return 'No deadline';
        const date = new Date(dateString);
        return date.toLocaleDateString() + ' ' + date.toLocaleTimeString();
    }

    formatFileSize(bytes) {
        if (!bytes) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    showAlert(message, type = 'info') {
        try {
            const alertDiv = document.createElement('div');
            alertDiv.className = `alert alert-${type} alert-dismissible fade show position-fixed`;
            alertDiv.style.cssText = 'top: 20px; right: 20px; z-index: 9999; min-width: 300px; max-width: 400px;';
            alertDiv.innerHTML = `
                ${message}
                <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
            `;
            
            document.body.appendChild(alertDiv);
            
            // Auto-remove after 5 seconds
            setTimeout(() => {
                try {
                    if (alertDiv && alertDiv.parentNode) {
                        alertDiv.parentNode.removeChild(alertDiv);
                    }
                } catch (e) {
                    console.warn('Error removing alert:', e);
                }
            }, 5000);
        } catch (error) {
            console.error('Error showing alert:', error);
            // Fallback to console log
            console.log(`Alert [${type}]: ${message}`);
        }
    }
}

// Global functions for HTML onclick handlers
function showDashboard() {
    app.showDashboard();
}

function showActivities() {
    app.showActivities();
}

function showReports() {
    app.showReports();
}

function filterReport() {
    app.filterReport();
}

function showAdmin() {
    app.showAdmin();
}

function logout() {
    app.logout();
}

function showCreateActivityModal() {
    app.showCreateActivityModal();
}

function createActivity() {
    app.createActivity();
}

function showCreateUserModal() {
    app.showCreateUserModal();
}

function createUser() {
    app.createUser();
}

function showRegisterModal() {
    const modal = new bootstrap.Modal(document.getElementById('registerModal'));
    modal.show();
}

function register() {
    app.register();
}

function filterAdminActivities() {
    // Implementation for filtering admin activities
    console.log('Filter admin activities');
}

function searchAdminActivities() {
    // Implementation for searching admin activities
    console.log('Search admin activities');
}

function updateActivity() {
    app.updateActivity();
}

function createSubactivity() {
    app.createSubactivity();
}

function uploadFile() {
    app.uploadFile();
}

function createMetric() {
    app.createMetric();
}

function downloadFile(fileId, fileName) {
    app.downloadFile(fileId, fileName);
}

function updateMetric() {
    app.updateMetric();
}

function filterActivities() {
    // Implementation for filtering activities
    console.log('Filter activities');
}

function searchActivities() {
    // Implementation for searching activities
    console.log('Search activities');
}

// Initialize the application
const app = new MonitoringApp();
