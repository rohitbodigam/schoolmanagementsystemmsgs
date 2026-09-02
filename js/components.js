/**
 * ============================================
 * COMPONENTS.JS - Reusable UI Components
 * HTML generators for stat cards, tables, etc.
 * ============================================
 */

const Components = {
    /**
     * Creates a stat card HTML
     * @param {Object} config - { title, value, change, changeDir, icon, iconBg, iconColor, accentColor }
     */
    statCard(config) {
        const changeHtml = config.change
            ? `<span class="stat-change ${config.changeDir || 'up'}">
                 <i class="bi bi-arrow-${config.changeDir === 'down' ? 'down' : 'up'}-short"></i> ${config.change}
               </span>`
            : '';

        return `
        <div class="stat-card" style="--stat-accent: ${config.accentColor || 'var(--primary)'}">
            <div class="stat-card-info">
                <h3>${config.title}</h3>
                <div class="stat-value">${config.value}</div>
                ${changeHtml}
            </div>
            <div class="stat-card-icon" style="background:${config.iconBg || 'var(--primary-light)'};color:${config.iconColor || 'var(--primary)'}">
                <i class="bi bi-${config.icon}"></i>
            </div>
        </div>`;
    },

    /**
     * Creates a data table with optional search and pagination
     * @param {Object} config - { id, columns, rows, searchable, pageSize }
     */
    dataTable(config) {
        const { id, columns, rows, searchable = true, pageSize = 10 } = config;

        const searchHtml = searchable
            ? `<div class="table-search">
                 <input type="text" placeholder="Search..." oninput="Components.filterTable('${id}', this.value)">
                 <i class="bi bi-search"></i>
               </div>`
            : '';

        const headerHtml = columns.map(col => `<th>${col.label}</th>`).join('');
        const bodyHtml = rows.map((row, idx) => {
            const cells = columns.map(col => `<td>${typeof col.render === 'function' ? col.render(row) : row[col.key]}</td>`).join('');
            return `<tr data-search-text="${columns.map(c => row[c.key] || '').join(' ').toLowerCase()}">${cells}</tr>`;
        }).join('');

        const totalPages = Math.ceil(rows.length / pageSize);
        const paginationHtml = totalPages > 1
            ? `<div class="card-footer">
                <div class="table-pagination">
                    <span class="pagination-info">Showing 1-${Math.min(pageSize, rows.length)} of ${rows.length}</span>
                    <div class="pagination-buttons">
                        ${Array.from({ length: Math.min(totalPages, 5) }, (_, i) =>
                `<button class="pagination-btn ${i === 0 ? 'active' : ''}" onclick="Components.goToPage('${id}', ${i + 1}, ${pageSize})">${i + 1}</button>`
            ).join('')}
                    </div>
                </div>
               </div>`
            : '';

        return `
        <div class="content-card" id="${id}">
            <div class="card-header">
                <div class="table-toolbar">
                    ${searchHtml}
                    <div class="table-filters">${config.filtersHtml || ''}</div>
                </div>
            </div>
            <div class="card-body" style="padding:0">
                <div class="table-wrapper">
                    <table class="data-table">
                        <thead><tr>${headerHtml}</tr></thead>
                        <tbody>${bodyHtml}</tbody>
                    </table>
                </div>
            </div>
            ${paginationHtml}
        </div>`;
    },

    /**
     * Filter table rows by search text
     */
    filterTable(tableId, query) {
        const table = document.getElementById(tableId);
        if (!table) return;
        const rows = table.querySelectorAll('tbody tr');
        const q = query.toLowerCase();
        rows.forEach(row => {
            const text = row.getAttribute('data-search-text') || row.textContent.toLowerCase();
            row.style.display = text.includes(q) ? '' : 'none';
        });
    },

    /**
     * Go to specific page in table
     */
    goToPage(tableId, page, pageSize) {
        const table = document.getElementById(tableId);
        if (!table) return;
        const rows = table.querySelectorAll('tbody tr');
        const start = (page - 1) * pageSize;
        const end = start + pageSize;

        rows.forEach((row, i) => {
            row.style.display = (i >= start && i < end) ? '' : 'none';
        });

        // Update active button
        const buttons = table.querySelectorAll('.pagination-btn');
        buttons.forEach((btn, i) => {
            btn.classList.toggle('active', i === page - 1);
        });

        // Update info
        const info = table.querySelector('.pagination-info');
        if (info) {
            info.textContent = `Showing ${start + 1}-${Math.min(end, rows.length)} of ${rows.length}`;
        }
    },

    /**
     * Creates a badge HTML
     * @param {string} text - Badge text
     * @param {string} type - primary|success|warning|danger|info
     */
    badge(text, type = 'primary') {
        return `<span class="badge badge-${type}"><span class="badge-dot"></span> ${text}</span>`;
    },

    /**
     * Creates status badge based on status string
     */
    statusBadge(status) {
        const map = {
            active: { text: 'Active', type: 'success' },
            inactive: { text: 'Inactive', type: 'warning' },
            blocked: { text: 'Blocked', type: 'danger' },
            paid: { text: 'Paid', type: 'success' },
            partial: { text: 'Partial', type: 'warning' },
            unpaid: { text: 'Unpaid', type: 'danger' },
            completed: { text: 'Completed', type: 'success' },
            upcoming: { text: 'Upcoming', type: 'info' },
            'due-soon': { text: 'Due Soon', type: 'warning' },
            present: { text: 'Present', type: 'success' },
            absent: { text: 'Absent', type: 'danger' }};
        const config = map[status] || { text: status, type: 'primary' };
        return this.badge(config.text, config.type);
    },

    /**
     * Creates a progress bar
     * @param {number} percentage - 0-100
     * @param {string} color - CSS color
     */
    progressBar(percentage, color = 'var(--primary)') {
        return `
        <div class="progress-bar-wrapper">
            <div class="progress-bar-fill" style="width:${percentage}%; background:${color}"></div>
        </div>`;
    },

    /**
     * Creates a user avatar + info cell for tables
     */
    userCell(name, subtitle, avatarUrl) {
        const initials = name.split(' ').map(w => w[0]).join('').substring(0, 2);
        const bg = `hsl(${name.length * 37 % 360}, 60%, 50%)`;
        
        const avatarHtml = avatarUrl 
            ? `<img src="${avatarUrl}" class="table-user-avatar" style="object-fit: cover; border: 1px solid var(--border-color)">`
            : `<div class="table-user-avatar" style="background:${bg}">${initials}</div>`;

        return `
        <div class="table-user">
            ${avatarHtml}
            <div class="table-user-info">
                <h4>${name}</h4>
                ${subtitle ? `<span>${subtitle}</span>` : ''}
            </div>
        </div>`;
    },

    /**
     * Branding Utility: Get current school info from session (no MockData).
     */
    getCurrentSchool() {
        const user = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');
        if (user.role === 'superadmin') return { name: 'System Admin', city: 'Platform', logo: '' };
        // School info is stored in the session object after login
        return {
            name:   user.schoolName || user.school || 'School',
            city:   '',
            logo:   ''
        };
    },

    /**
     * Creates action buttons for table rows
     */
    actionButtons(actions) {
        return actions.map(a =>
            `<button class="btn btn-sm ${a.class || 'btn-outline'}" onclick="${a.onclick}" title="${a.title || ''}">
                <i class="bi bi-${a.icon}"></i>
            </button>`
        ).join(' ');
    },

    /**
     * Creates an announcement card
     */
    announcement(item) {
        const borderColor = item.priority === 'high' ? 'var(--danger)' : item.priority === 'medium' ? 'var(--warning)' : 'var(--primary)';
        return `
        <div class="announcement-item" style="border-left-color: ${borderColor}; background: ${item.priority === 'high' ? 'var(--danger-light)' : item.priority === 'medium' ? 'var(--warning-light)' : 'var(--primary-light)'}">
            <h4>${item.title}</h4>
            <p>${item.message}</p>
            <div class="announcement-meta">
                <span><i class="bi bi-person"></i> ${item.author}</span>
                <span><i class="bi bi-calendar"></i> ${item.date}</span>
            </div>
        </div>`;
    },

    /**
     * Creates chart and initializes it
     * @param {string} id - Canvas element id
     * @param {Object} chartConfig - Chart.js configuration
     */
    createChart(id, chartConfig) {
        // Destroy existing chart if present
        if (window._charts && window._charts[id]) {
            window._charts[id].destroy();
        }
        if (!window._charts) window._charts = {};

        setTimeout(() => {
            const canvas = document.getElementById(id);
            if (!canvas) return;

            // Apply theme colors
            const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
            const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
            const textColor = isDark ? '#94A3B8' : '#64748B';

            if (chartConfig.options && chartConfig.options.scales) {
                Object.values(chartConfig.options.scales).forEach(scale => {
                    scale.grid = scale.grid || {};
                    scale.grid.color = gridColor;
                    scale.ticks = scale.ticks || {};
                    scale.ticks.color = textColor;
                });
            }

            if (chartConfig.options && chartConfig.options.plugins && chartConfig.options.plugins.legend) {
                chartConfig.options.plugins.legend.labels = chartConfig.options.plugins.legend.labels || {};
                chartConfig.options.plugins.legend.labels.color = textColor;
            }

            window._charts[id] = new Chart(canvas.getContext('2d'), chartConfig);
        }, 100);
    },

    /**
     * Creates a modal and shows it
     */
    showModal(title, bodyHtml, footerHtml) {
        document.getElementById('modalTitle').textContent = title;
        document.getElementById('modalBody').innerHTML = bodyHtml;
        if (footerHtml) {
            document.getElementById('modalFooter').innerHTML = footerHtml;
        }
        document.getElementById('appModal').classList.add('show');
        document.getElementById('modalOverlay').classList.add('show');
    },

    /**
     * Toast notification display
     */
    showNotification(message, type = 'info') {
        let container = document.getElementById('toastContainer');
        if (!container) {
            container = document.createElement('div');
            container.id = 'toastContainer';
            container.style.cssText = 'position:fixed;bottom:24px;right:24px;z-index:9999;display:flex;flex-direction:column;gap:10px;pointer-events:none;';
            document.body.appendChild(container);
        }
        const toast = document.createElement('div');
        const bg = type === 'success' ? '#10b981' : (type === 'error' || type === 'danger' ? '#ef4444' : '#6366f1');
        toast.style.cssText = `background:${bg};color:#fff;padding:12px 20px;border-radius:10px;font-size:14px;font-weight:600;box-shadow:0 10px 25px rgba(0,0,0,0.25);pointer-events:auto;transition:all 0.3s ease;display:flex;align-items:center;gap:10px;`;
        const icon = type === 'success' ? 'check-circle-fill' : (type === 'error' || type === 'danger' ? 'exclamation-circle-fill' : 'info-circle-fill');
        toast.innerHTML = `<i class="bi bi-${icon}"></i> <span>${message}</span>`;
        container.appendChild(toast);
        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(10px)';
            setTimeout(() => toast.remove(), 300);
        }, 4000);
    },

    showToast(message, type = 'info') {
        return this.showNotification(message, type);
    },

    /**
     * Form field generator
     */
    formField(label, inputHtml) {
        return `
        <div style="margin-bottom:16px">
            <label class="form-label-custom">${label}</label>
            ${inputHtml}
        </div>`;
    },

    /**
     * Image Upload Field with Preview
     * @param {string} label - Field label
     * @param {string} id - Input ID
     * @param {string} currentUrl - Existing image URL or Base64
     */
    imageUploadField(label, id, currentUrl = '') {
        const previewId = `${id}Preview`;
        const hiddenId = `${id}Data`;
        return `
        <div style="margin-bottom:16px">
            <label class="form-label-custom">${label}</label>
            <div class="image-upload-wrapper" style="display:flex;align-items:center;gap:15px;padding:12px;background:var(--bg-hover);border:1px dashed var(--border-color);border-radius:10px">
                <div id="${previewId}" class="image-upload-preview" style="width:60px;height:60px;border-radius:8px;background:${currentUrl ? 'none' : 'var(--border-light)'};display:flex;align-items:center;justify-content:center;overflow:hidden;border:1px solid var(--border-color)">
                    ${currentUrl ? `<img src="${currentUrl}" style="width:100%;height:100%;object-fit:cover">` : '<i class="bi bi-image" style="font-size:24px;color:var(--text-muted)"></i>'}
                </div>
                <div style="flex:1">
                    <input type="file" id="${id}" accept="image/*" style="display:none" onchange="Components.handleImageUpload(this, '${previewId}', '${hiddenId}')">
                    <button type="button" class="btn btn-outline btn-sm" onclick="document.getElementById('${id}').click()">
                        <i class="bi bi-upload"></i> Choose Photo
                    </button>
                    <p style="font-size:11px;color:var(--text-muted);margin-top:5px">JPG, PNG or GIF (Max 2MB)</p>
                    <input type="hidden" id="${hiddenId}" value="${currentUrl}">
                </div>
            </div>
        </div>`;
    },

    /**
     * Global Image Upload Handler
     */
    async handleImageUpload(input, previewId, hiddenId) {
        const file = input.files[0];
        if (!file) return;

        // Size check (2MB)
        if (file.size > 2 * 1024 * 1024) {
            alert('File too large. Max 2MB allowed.');
            input.value = '';
            return;
        }

        const preview = document.getElementById(previewId);
        const originalContent = preview.innerHTML;
        preview.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100%"><i class="bi bi-arrow-repeat spin" style="font-size:24px;color:var(--primary)"></i></div>';

        // ── Case A: Cloudinary is configured (Live Mode) ──
        if (typeof CLOUDINARY_READY !== 'undefined' && CLOUDINARY_READY) {
            try {
                const formData = new FormData();
                formData.append('file', file);
                formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

                const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, {
                    method: 'POST',
                    body: formData
                });
                const data = await res.json();
                
                if (data.secure_url) {
                    document.getElementById(hiddenId).value = data.secure_url;
                    preview.innerHTML = `<img src="${data.secure_url}" style="width:100%;height:100%;object-fit:cover">`;
                    preview.style.background = 'none';
                    return;
                } else {
                    throw new Error(data.error?.message || 'Upload failed');
                }
            } catch (err) {
                console.error('[Cloudinary] Upload Error:', err);
                // Fallback to local on error
            }
        } 
        
        // ── Case B: Local Base64 fallback (Demo Mode) ──
        const reader = new FileReader();
        reader.onload = (e) => {
            const base64 = e.target.result;
            document.getElementById(hiddenId).value = base64;
            preview.innerHTML = `<img src="${base64}" style="width:100%;height:100%;object-fit:cover">`;
            preview.style.background = 'none';
        };
        reader.readAsDataURL(file);
    },

    /**
     * Empty state component
     */
    emptyState(icon, title, message) {
        return `
        <div class="empty-state">
            <i class="bi bi-${icon}"></i>
            <h3>${title}</h3>
            <p>${message}</p>
        </div>`;
    },

    /**
     * Initializes column filters on a data table
     * @param {string} tableId - The table element ID
     * @param {Array} columns - Array of { key, label, type } where type is 'text', 'select', or 'none'
     *   For 'select', unique values are extracted from the column automatically.
     *   If omitted, type defaults to auto-detection.
     */
    initColumnFilters(tableId, columns) {
        const table = document.getElementById(tableId);
        if (!table) return;

        const thead = table.querySelector('thead');
        const tbody = table.querySelector('tbody');
        if (!thead || !tbody) return;

        // Remove any existing filter row
        const existingFilter = thead.querySelector('.col-filter-row');
        if (existingFilter) existingFilter.remove();

        // Build filter row
        const filterRow = document.createElement('tr');
        filterRow.className = 'col-filter-row';

        columns.forEach((col, index) => {
            const td = document.createElement('td');

            if (col.type === 'none') {
                td.innerHTML = '';
            } else if (col.type === 'select') {
                // Extract unique values from column
                const values = new Set();
                tbody.querySelectorAll('tr').forEach(row => {
                    const cell = row.querySelectorAll('td')[index];
                    if (cell) {
                        const text = cell.textContent.trim();
                        if (text) values.add(text);
                    }
                });
                const sortedValues = [...values].sort();
                td.innerHTML = `
                    <select class="col-filter-input" data-col="${index}" onchange="Components.applyColumnFilters('${tableId}')">
                        <option value="">All</option>
                        ${sortedValues.map(v => `<option value="${v}">${v}</option>`).join('')}
                    </select>`;
            } else {
                // Text search
                td.innerHTML = `
                    <input class="col-filter-input" type="text" data-col="${index}" 
                           placeholder="Filter..." 
                           oninput="Components.applyColumnFilters('${tableId}')">`;
            }

            filterRow.appendChild(td);
        });

        thead.appendChild(filterRow);
    },

    /**
     * Applies column filters to a table
     */
    applyColumnFilters(tableId) {
        const table = document.getElementById(tableId);
        if (!table) return;

        const filters = table.querySelectorAll('.col-filter-row .col-filter-input');
        const rows = table.querySelectorAll('tbody tr');
        let visibleCount = 0;

        rows.forEach(row => {
            let show = true;
            const cells = row.querySelectorAll('td');

            filters.forEach(filter => {
                const colIndex = parseInt(filter.dataset.col);
                const filterValue = filter.value.toLowerCase().trim();
                if (!filterValue) return;

                const cell = cells[colIndex];
                if (!cell) return;
                const cellText = cell.textContent.trim().toLowerCase();

                if (filter.tagName === 'SELECT') {
                    if (filterValue && cellText !== filterValue.toLowerCase()) show = false;
                } else {
                    if (!cellText.includes(filterValue)) show = false;
                }
            });

            row.style.display = show ? '' : 'none';
            if (show) visibleCount++;
        });

        // Update result count if exists
        const counter = table.closest('.content-card')?.querySelector('.filter-result-count');
        if (counter) {
            counter.textContent = `Showing ${visibleCount} of ${rows.length}`;
        }
    },

    /**
     * Clears all column filters on a table
     */
    clearColumnFilters(tableId) {
        const table = document.getElementById(tableId);
        if (!table) return;
        table.querySelectorAll('.col-filter-row .col-filter-input').forEach(f => {
            f.value = '';
        });
        this.applyColumnFilters(tableId);
    }
};
