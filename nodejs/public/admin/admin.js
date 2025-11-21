// Mika AI Admin Panel

let currentUser = null;
let systemStatus = { aurora_configured: false, newapi_configured: false };
let availableModels = [];

// Initialize
document.addEventListener('DOMContentLoaded', async () => {
    await checkAuth();
});

// Check authentication
async function checkAuth() {
    try {
        const response = await fetch('/auth/me');
        if (response.ok) {
            currentUser = await response.json();

            if (!currentUser.is_admin) {
                alert('Access denied. Admin privileges required.');
                window.location.href = '/';
                return;
            }

            document.getElementById('adminEmail').textContent = currentUser.email;
            document.getElementById('loginScreen').classList.add('hidden');
            document.getElementById('adminPanel').classList.remove('hidden');

            await loadSystemStatus();
            await loadConfig();
        } else {
            showLoginScreen();
        }
    } catch (error) {
        console.error('Auth check failed:', error);
        showLoginScreen();
    }
}

// Show login screen
function showLoginScreen() {
    document.getElementById('loginScreen').classList.remove('hidden');
    document.getElementById('adminPanel').classList.add('hidden');
}

// Login
async function login(event) {
    event.preventDefault();

    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;

    try {
        const response = await fetch('/auth/admin/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });

        if (response.ok) {
            await checkAuth();
        } else {
            const error = await response.json();
            document.getElementById('loginError').textContent = error.message || 'Login failed';
            document.getElementById('loginError').classList.remove('hidden');
        }
    } catch (error) {
        document.getElementById('loginError').textContent = 'Login failed: ' + error.message;
        document.getElementById('loginError').classList.remove('hidden');
    }
}

// Logout
async function logout() {
    await fetch('/auth/logout', { method: 'POST' });
    window.location.reload();
}

// Load system status
async function loadSystemStatus() {
    try {
        const response = await fetch('/admin/api/status');
        if (response.ok) {
            systemStatus = await response.json();
            updateTabsAccess();
        }
    } catch (error) {
        console.error('Failed to load system status:', error);
    }
}

// Update tabs access based on configuration status
function updateTabsAccess() {
    const tabs = ['newapiTab', 'modelsTab', 'agentTab', 'billingTab', 'rateLimitTab', 'logsTab'];

    if (systemStatus.aurora_configured) {
        tabs.forEach(tabId => {
            document.getElementById(tabId).disabled = false;
        });
    }
}

// Switch tab
function switchTab(tabName) {
    // Update tab buttons
    document.querySelectorAll('.tab').forEach(tab => tab.classList.remove('active'));
    event.target.classList.add('active');

    // Update tab content
    document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
    document.getElementById(`${tabName}-tab`).classList.add('active');

    // Load tab-specific data
    if (tabName === 'models') {
        loadAvailableModels();
    } else if (tabName === 'logs') {
        loadBillingLogs();
        loadUsers();
    } else if (tabName === 'agent') {
        loadAgentConfig();
    }
}

// Load configuration
async function loadConfig() {
    try {
        const response = await fetch('/admin/api/config');
        if (!response.ok) return;

        const config = await response.json();

        // Aurora config
        if (config.aurora_oauth) {
            document.getElementById('auroraBaseUrl').value = config.aurora_oauth.base_url || '';
            document.getElementById('auroraClientId').value = config.aurora_oauth.client_id || '';
            document.getElementById('auroraClientSecret').value = config.aurora_oauth.client_secret || '';
            document.getElementById('auroraRedirectUri').value = config.aurora_oauth.redirect_uri || '';
            document.getElementById('auroraServiceKey').value = config.aurora_oauth.service_key || 'ai_generate';
        }

        // newapi config
        if (config.newapi) {
            document.getElementById('newapiBaseUrl').value = config.newapi.base_url || '';
            document.getElementById('newapiApiKey').value = config.newapi.api_key || '';
        }

        // Models config
        if (config.models) {
            document.getElementById('defaultModel').value = config.models.default_model || 'gpt-4o-mini';
            document.getElementById('titleGenerationModel').value = config.models.title_generation_model || 'gpt-4o-mini';
        }

        // Billing config
        if (config.billing) {
            document.getElementById('thresholdTokens').value = config.billing.thresholdTokens || 10000;
            document.getElementById('auroraDeductionUnit').value = config.billing.auroraDeductionUnit || 10;
        }

        // Rate limit config
        if (config.rate_limit) {
            document.getElementById('rateLimitWindow').value = config.rate_limit.windowMs || 60000;
            document.getElementById('rateLimitMax').value = config.rate_limit.maxRequests || 30;
            document.getElementById('rateLimitStreams').value = config.rate_limit.maxConcurrentStreams || 3;
        }
    } catch (error) {
        console.error('Failed to load config:', error);
    }
}

// Save Aurora config
async function saveAuroraConfig(event) {
    event.preventDefault();

    const config = {
        base_url: document.getElementById('auroraBaseUrl').value,
        client_id: document.getElementById('auroraClientId').value,
        client_secret: document.getElementById('auroraClientSecret').value,
        redirect_uri: document.getElementById('auroraRedirectUri').value,
        service_key: document.getElementById('auroraServiceKey').value
    };

    try {
        const response = await fetch('/admin/api/config/aurora', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(config)
        });

        const result = await response.json();

        const statusDiv = document.getElementById('auroraStatus');
        statusDiv.classList.remove('hidden');

        if (response.ok) {
            statusDiv.innerHTML = `
                <div class="alert success">
                    Configuration saved successfully!
                    <br><br>
                    <strong>Next step:</strong> Complete OAuth2 authorization by logging in as a regular user.
                    <br><br>
                    <a href="/auth/login" target="_blank" class="btn btn-primary">Start OAuth2 Authorization</a>
                </div>
            `;
            await loadSystemStatus();
        } else {
            statusDiv.innerHTML = `<div class="alert error">${result.message || 'Failed to save configuration'}</div>`;
        }
    } catch (error) {
        document.getElementById('auroraStatus').innerHTML = `<div class="alert error">Error: ${error.message}</div>`;
        document.getElementById('auroraStatus').classList.remove('hidden');
    }
}

// Save newapi config
async function saveNewapiConfig(event) {
    event.preventDefault();

    const config = {
        base_url: document.getElementById('newapiBaseUrl').value,
        api_key: document.getElementById('newapiApiKey').value
    };

    try {
        const response = await fetch('/admin/api/config/newapi', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(config)
        });

        const result = await response.json();

        const statusDiv = document.getElementById('newapiStatus');
        statusDiv.classList.remove('hidden');

        if (response.ok) {
            statusDiv.innerHTML = `<div class="alert success">Configuration saved and tested successfully! Found ${result.models_count} models.</div>`;
            await loadSystemStatus();
        } else {
            statusDiv.innerHTML = `<div class="alert error">${result.message || 'Failed to save configuration'}</div>`;
        }
    } catch (error) {
        document.getElementById('newapiStatus').innerHTML = `<div class="alert error">Error: ${error.message}</div>`;
        document.getElementById('newapiStatus').classList.remove('hidden');
    }
}

// Load available models
async function loadAvailableModels() {
    try {
        const response = await fetch('/admin/api/models/available');

        if (!response.ok) {
            throw new Error('Failed to fetch models');
        }

        const data = await response.json();
        availableModels = data.models;

        const container = document.getElementById('modelsList');
        container.innerHTML = '';

        if (availableModels.length === 0) {
            container.innerHTML = '<div class="loading">No models found</div>';
            return;
        }

        availableModels.forEach(model => {
            const item = document.createElement('div');
            item.className = 'model-item';
            item.innerHTML = `
                <input type="checkbox" id="model-${model.id}" value="${model.id}" checked>
                <label for="model-${model.id}">${model.id}</label>
            `;
            container.appendChild(item);
        });
    } catch (error) {
        document.getElementById('modelsList').innerHTML = `<div class="alert error">${error.message}</div>`;
    }
}

// Save models config
async function saveModelsConfig() {
    const defaultModel = document.getElementById('defaultModel').value;
    const titleGenerationModel = document.getElementById('titleGenerationModel').value;
    const enabledModels = Array.from(document.querySelectorAll('#modelsList input:checked')).map(cb => cb.value);

    const config = {
        default_model: defaultModel,
        title_generation_model: titleGenerationModel,
        enabled_models: enabledModels,
        model_aliases: {}
    };

    try {
        const response = await fetch('/admin/api/config/models', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(config)
        });

        const result = await response.json();

        const statusDiv = document.getElementById('modelsStatus');
        statusDiv.classList.remove('hidden');

        if (response.ok) {
            statusDiv.innerHTML = `<div class="alert success">Models configuration saved successfully!</div>`;
        } else {
            statusDiv.innerHTML = `<div class="alert error">${result.message || 'Failed to save configuration'}</div>`;
        }
    } catch (error) {
        document.getElementById('modelsStatus').innerHTML = `<div class="alert error">Error: ${error.message}</div>`;
        document.getElementById('modelsStatus').classList.remove('hidden');
    }
}

// Save billing config
async function saveBillingConfig() {
    const config = {
        thresholdTokens: parseInt(document.getElementById('thresholdTokens').value),
        auroraDeductionUnit: parseInt(document.getElementById('auroraDeductionUnit').value)
    };

    try {
        const response = await fetch('/admin/api/config/billing', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(config)
        });

        const result = await response.json();

        const statusDiv = document.getElementById('billingStatus');
        statusDiv.classList.remove('hidden');

        if (response.ok) {
            statusDiv.innerHTML = `<div class="alert success">Billing configuration saved successfully!</div>`;
        } else {
            statusDiv.innerHTML = `<div class="alert error">${result.message || 'Failed to save configuration'}</div>`;
        }
    } catch (error) {
        document.getElementById('billingStatus').innerHTML = `<div class="alert error">Error: ${error.message}</div>`;
        document.getElementById('billingStatus').classList.remove('hidden');
    }
}

// Save rate limit config
async function saveRateLimitConfig() {
    const config = {
        windowMs: parseInt(document.getElementById('rateLimitWindow').value),
        maxRequests: parseInt(document.getElementById('rateLimitMax').value),
        maxConcurrentStreams: parseInt(document.getElementById('rateLimitStreams').value)
    };

    try {
        const response = await fetch('/admin/api/config/rate-limit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(config)
        });

        const result = await response.json();

        const statusDiv = document.getElementById('rateLimitStatus');
        statusDiv.classList.remove('hidden');

        if (response.ok) {
            statusDiv.innerHTML = `<div class="alert success">Rate limit configuration saved successfully!</div>`;
        } else {
            statusDiv.innerHTML = `<div class="alert error">${result.message || 'Failed to save configuration'}</div>`;
        }
    } catch (error) {
        document.getElementById('rateLimitStatus').innerHTML = `<div class="alert error">Error: ${error.message}</div>`;
        document.getElementById('rateLimitStatus').classList.remove('hidden');
    }
}

// Load billing logs
async function loadBillingLogs() {
    try {
        const response = await fetch('/admin/api/billing/logs?limit=50');
        if (!response.ok) throw new Error('Failed to fetch logs');

        const data = await response.json();
        const container = document.getElementById('billingLogsContainer');

        if (data.logs.length === 0) {
            container.innerHTML = '<div class="loading">No billing logs found</div>';
            return;
        }

        container.innerHTML = '';

        data.logs.forEach(log => {
            const logDiv = document.createElement('div');
            logDiv.className = `log-entry ${log.success ? 'success' : 'error'}`;
            logDiv.innerHTML = `
                <strong>${log.email || 'Unknown'}</strong> -
                ${log.tokens_batch} tokens -
                ${log.success ? '✓ Success' : '✗ Failed'} -
                ${new Date(log.created_at).toLocaleString()}
                <br>
                <small>Response: ${log.aurora_response_code} - ${JSON.stringify(JSON.parse(log.aurora_response_body)).substring(0, 100)}</small>
            `;
            container.appendChild(logDiv);
        });
    } catch (error) {
        document.getElementById('billingLogsContainer').innerHTML = `<div class="alert error">${error.message}</div>`;
    }
}

// Load users
async function loadUsers() {
    try {
        const response = await fetch('/admin/api/users?limit=100');
        if (!response.ok) throw new Error('Failed to fetch users');

        const data = await response.json();
        const container = document.getElementById('usersContainer');

        if (data.users.length === 0) {
            container.innerHTML = '<div class="loading">No users found</div>';
            return;
        }

        let html = '<table><thead><tr><th>Email</th><th>Admin</th><th>Blocked</th><th>Created</th><th>Actions</th></tr></thead><tbody>';

        data.users.forEach(user => {
            html += `
                <tr>
                    <td>${user.email}</td>
                    <td>${user.is_admin ? 'Yes' : 'No'}</td>
                    <td>${user.is_blocked ? '🚫 Blocked' : '✓ Active'}</td>
                    <td>${new Date(user.created_at).toLocaleDateString()}</td>
                    <td>
                        ${!user.is_admin ? `
                            <button class="btn btn-${user.is_blocked ? 'success' : 'danger'}" style="font-size: 12px; padding: 4px 8px;" onclick="toggleBlockUser(${user.id}, ${!user.is_blocked})">
                                ${user.is_blocked ? 'Unblock' : 'Block'}
                            </button>
                        ` : ''}
                    </td>
                </tr>
            `;
        });

        html += '</tbody></table>';
        container.innerHTML = html;
    } catch (error) {
        document.getElementById('usersContainer').innerHTML = `<div class="alert error">${error.message}</div>`;
    }
}

// Toggle block user
async function toggleBlockUser(userId, block) {
    try {
        const response = await fetch(`/admin/api/users/${userId}/block`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ blocked: block })
        });

        if (response.ok) {
            await loadUsers();
        } else {
            alert('Failed to update user status');
        }
    } catch (error) {
        alert('Error: ' + error.message);
    }
}

// ========================================
// Agent Configuration Functions
// ========================================

// Load Agent configuration
async function loadAgentConfig() {
    try {
        // Load current config
        const configResponse = await fetch('/admin/api/config/agent');
        const configData = await configResponse.json();

        if (configData.success) {
            const config = configData.config;
            document.getElementById('agentEnabled').checked = config.enabled || false;
            document.getElementById('thinkingBudget').value = config.thinking_budget || 4096;
            document.getElementById('defaultSearchEnabled').checked = config.default_search_enabled || false;
        }

        // Load available variants
        const variantsResponse = await fetch('/admin/api/agent/variants');
        const variantsData = await variantsResponse.json();

        if (variantsData.success) {
            const variants = variantsData.variants;

            // Filter OpenAI variants for submodels and normalize
            const openaiVariants = variants.filter(v => v.call_format === 'openai');

            // Filter Gemini variants for final model
            const geminiVariants = variants.filter(v => v.call_format === 'google');

            // Populate submodels list (checkboxes)
            const submodelsList = document.getElementById('submodelsList');
            if (openaiVariants.length > 0) {
                submodelsList.innerHTML = openaiVariants.map(v => `
                    <label style="display: flex; align-items: center; margin-bottom: 8px; padding: 6px; border-radius: 4px; cursor: pointer; transition: background 0.2s;" onmouseover="this.style.background='var(--bg-tertiary)'" onmouseout="this.style.background='transparent'">
                        <input type="checkbox" class="submodel-checkbox" value="${v.virtual_name}" style="margin-right: 8px; width: 16px; height: 16px; cursor: pointer;">
                        <span style="font-size: 14px;">${v.display_name}</span>
                    </label>
                `).join('');

                // Restore selected submodels
                if (configData.success && configData.config.submodels) {
                    configData.config.submodels.forEach(sm => {
                        const checkbox = submodelsList.querySelector(`input[value="${sm}"]`);
                        if (checkbox) checkbox.checked = true;
                    });
                }
            } else {
                submodelsList.innerHTML = '<small class="alert error">No OpenAI variants available. Please configure newapi first.</small>';
            }

            // Populate normalize model dropdown
            const normalizeSelect = document.getElementById('normalizeModel');
            normalizeSelect.innerHTML = '<option value="">-- Select Normalize Model --</option>' +
                openaiVariants.map(v => `<option value="${v.virtual_name}">${v.display_name}</option>`).join('');

            if (configData.success && configData.config.normalize_model) {
                normalizeSelect.value = configData.config.normalize_model;
            }

            // Populate final model dropdown
            const finalSelect = document.getElementById('finalModel');
            if (geminiVariants.length > 0) {
                finalSelect.innerHTML = '<option value="">-- Select Final Model --</option>' +
                    geminiVariants.map(v => `<option value="${v.virtual_name}">${v.display_name}</option>`).join('');

                if (configData.success && configData.config.final_model) {
                    finalSelect.value = configData.config.final_model;
                }
            } else {
                finalSelect.innerHTML = '<option value="">No Gemini variants available</option>';
            }
        }

    } catch (error) {
        console.error('Load Agent config error:', error);
        document.getElementById('agentStatus').innerHTML = `<div class="alert error">Failed to load: ${error.message}</div>`;
        document.getElementById('agentStatus').classList.remove('hidden');
    }
}

// Save Agent configuration
async function saveAgentConfig() {
    try {
        const enabled = document.getElementById('agentEnabled').checked;

        // Collect selected submodels
        const submodels = Array.from(document.querySelectorAll('.submodel-checkbox:checked'))
            .map(cb => cb.value);

        const normalizeModel = document.getElementById('normalizeModel').value;
        const finalModel = document.getElementById('finalModel').value;
        const thinkingBudget = parseInt(document.getElementById('thinkingBudget').value);
        const defaultSearchEnabled = document.getElementById('defaultSearchEnabled').checked;

        const config = {
            enabled,
            submodels,
            normalize_model: normalizeModel,
            final_model: finalModel,
            thinking_budget: thinkingBudget,
            default_search_enabled: defaultSearchEnabled
        };

        const response = await fetch('/admin/api/config/agent', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(config)
        });

        const result = await response.json();

        const statusDiv = document.getElementById('agentStatus');
        statusDiv.classList.remove('hidden');

        if (response.ok) {
            statusDiv.innerHTML = `<div class="alert success">${result.message}</div>`;
        } else {
            statusDiv.innerHTML = `<div class="alert error">${result.message || 'Failed to save configuration'}</div>`;
        }
    } catch (error) {
        document.getElementById('agentStatus').innerHTML = `<div class="alert error">Error: ${error.message}</div>`;
        document.getElementById('agentStatus').classList.remove('hidden');
    }
}
