// Settings View
const Settings = {
    currentView: 'main', // main | norm | notifications | beverages

    async render() {
        switch (this.currentView) {
            case 'norm': return this.renderNorm();
            case 'notifications': return this.renderNotifications();
            case 'beverages': return this.renderBeverages();
            default: return this.renderMain();
        }
    },

    async renderMain() {
        const settings = await db.getSettings();
        const normMl = settings.useAutoNorm
            ? Math.round(settings.weightKg * 30 * settings.activityCoefficient)
            : settings.fixedNormMl;

        return `
            <div class="settings-group-title">Дневная норма</div>
            <div class="settings-group">
                <div class="settings-row" id="nav-norm">
                    <span class="icon">💧</span>
                    <span class="label">Норма воды</span>
                    <span class="value">${normMl} мл</span>
                    <span class="arrow">›</span>
                </div>
            </div>

            <div class="settings-group-title">Уведомления</div>
            <div class="settings-group">
                <div class="settings-row" id="nav-notifications">
                    <span class="icon">🔔</span>
                    <span class="label">Напоминания</span>
                    <span class="value">${settings.notificationsEnabled ? 'Вкл' : 'Выкл'}</span>
                    <span class="arrow">›</span>
                </div>
            </div>

            <div class="settings-group-title">Напитки</div>
            <div class="settings-group">
                <div class="settings-row" id="nav-beverages">
                    <span class="icon">📋</span>
                    <span class="label">Управление напитками</span>
                    <span class="arrow">›</span>
                </div>
            </div>

            <div class="settings-group-title">О приложении</div>
            <div class="settings-group">
                <div class="settings-row" style="cursor:default">
                    <span class="label">Версия</span>
                    <span class="value">1.0 PWA</span>
                </div>
            </div>
        `;
    },

    async renderNorm() {
        const settings = await db.getSettings();
        const normMl = settings.useAutoNorm
            ? Math.round(settings.weightKg * 30 * settings.activityCoefficient)
            : settings.fixedNormMl;

        return `
            <div class="form-section">
                <div class="form-row">
                    <label>Автоматический расчёт</label>
                    <label class="toggle">
                        <input type="checkbox" id="use-auto" ${settings.useAutoNorm ? 'checked' : ''}>
                        <span class="toggle-slider"></span>
                    </label>
                </div>
            </div>

            <div id="norm-fields">
            ${settings.useAutoNorm ? `
                <div class="settings-group-title">Параметры</div>
                <div class="form-section">
                    <div class="form-row">
                        <label>Вес</label>
                        <input type="number" id="weight-input" value="${settings.weightKg}" step="0.5" min="30" max="250">
                        <span class="unit">кг</span>
                    </div>
                    <div class="form-row">
                        <label>Активность</label>
                        <select id="activity-select">
                            <option value="1.0" ${settings.activityCoefficient === 1.0 ? 'selected' : ''}>Малоподвижный</option>
                            <option value="1.2" ${settings.activityCoefficient === 1.2 ? 'selected' : ''}>Умеренная</option>
                            <option value="1.4" ${settings.activityCoefficient === 1.4 ? 'selected' : ''}>Высокая</option>
                        </select>
                    </div>
                </div>
            ` : `
                <div class="settings-group-title">Фиксированная норма</div>
                <div class="form-section">
                    <div class="form-row">
                        <label>Дневная норма</label>
                        <input type="number" id="fixed-norm" value="${settings.fixedNormMl}" step="50" min="500" max="5000">
                        <span class="unit">мл</span>
                    </div>
                </div>
            `}
            </div>

            <div class="norm-preview">
                <div class="label">Рассчитанная норма</div>
                <div class="value" id="norm-preview-value">${normMl} мл</div>
            </div>
        `;
    },

    async renderNotifications() {
        const settings = await db.getSettings();
        const supported = NotificationService.isSupported();
        const permission = NotificationService.getPermissionStatus();

        const intervals = [30, 60, 90, 120, 180, 240];
        const intervalLabels = {
            30: '30 мин', 60: '1 ч', 90: '1.5 ч',
            120: '2 ч', 180: '3 ч', 240: '4 ч'
        };

        let html = `
            <div class="form-section">
                <div class="form-row">
                    <label>Напоминания</label>
                    <label class="toggle">
                        <input type="checkbox" id="notif-toggle" ${settings.notificationsEnabled ? 'checked' : ''} ${!supported ? 'disabled' : ''}>
                        <span class="toggle-slider"></span>
                    </label>
                </div>
            </div>
        `;

        if (!supported) {
            html += `<div style="padding:12px 16px;color:var(--red);font-size:14px">
                Уведомления не поддерживаются в этом браузере.
            </div>`;
        } else if (permission === 'denied') {
            html += `<div style="padding:12px 16px;color:var(--red);font-size:14px">
                Уведомления запрещены. Разрешите их в настройках Safari.
            </div>`;
        }

        if (settings.notificationsEnabled) {
            html += `
                <div class="settings-group-title">Интервал</div>
                <div class="form-section">
                    <div class="form-row">
                        <label>Каждые</label>
                        <select id="notif-interval">
                            ${intervals.map(v => `
                                <option value="${v}" ${settings.notificationIntervalMinutes === v ? 'selected' : ''}>${intervalLabels[v]}</option>
                            `).join('')}
                        </select>
                    </div>
                </div>

                <div class="settings-group-title">Активные часы</div>
                <div class="form-section">
                    <div class="form-row">
                        <label>Начало</label>
                        <select id="notif-start">
                            ${[5,6,7,8,9,10,11,12].map(h => `
                                <option value="${h}" ${settings.activeHoursStart === h ? 'selected' : ''}>${String(h).padStart(2,'0')}:00</option>
                            `).join('')}
                        </select>
                    </div>
                    <div class="form-row">
                        <label>Конец</label>
                        <select id="notif-end">
                            ${[18,19,20,21,22,23].map(h => `
                                <option value="${h}" ${settings.activeHoursEnd === h ? 'selected' : ''}>${String(h).padStart(2,'0')}:00</option>
                            `).join('')}
                        </select>
                    </div>
                </div>
            `;

            const totalMin = (settings.activeHoursEnd - settings.activeHoursStart) * 60;
            const count = settings.notificationIntervalMinutes > 0
                ? Math.floor(totalMin / settings.notificationIntervalMinutes)
                : 0;

            html += `
                <div class="form-section">
                    <div class="form-row" style="cursor:default">
                        <label>Уведомлений в день</label>
                        <span class="value" id="notif-count">${count}</span>
                    </div>
                </div>
            `;
        }

        return html;
    },

    async renderBeverages() {
        const categories = await db.getCategories();
        let html = '';

        for (const cat of categories) {
            const beverages = await db.getBeveragesByCategory(cat.id);
            beverages.sort((a, b) => a.name.localeCompare(b.name));

            html += `<div class="bev-category-header">${cat.icon} ${cat.name}</div>`;
            html += `<div class="form-section">`;

            for (const bev of beverages) {
                html += `
                    <div class="bev-edit-row">
                        <span class="bev-edit-name">${bev.name}</span>
                        <input type="number" class="bev-edit-coeff" data-bev-id="${bev.id}"
                               value="${bev.coefficient}" step="0.05" min="-1" max="1">
                        <button class="btn-danger bev-delete" data-bev-id="${bev.id}" style="margin-left:8px">✕</button>
                    </div>
                `;
            }

            html += `
                <div class="add-row">
                    <button class="add-bev-btn" data-cat-id="${cat.id}" data-cat-name="${cat.name}">+ Добавить напиток</button>
                </div>
            </div>`;
        }

        html += `
            <div style="padding:16px;display:flex;gap:8px;flex-direction:column">
                <button class="btn-secondary" id="add-category-btn" style="width:100%;text-align:center">+ Добавить категорию</button>
                <button class="btn-danger" id="reset-defaults-btn" style="width:100%;text-align:center;padding:12px">Сбросить к начальным</button>
            </div>
        `;

        return html;
    },

    bind() {
        switch (this.currentView) {
            case 'main': this.bindMain(); break;
            case 'norm': this.bindNorm(); break;
            case 'notifications': this.bindNotifications(); break;
            case 'beverages': this.bindBeverages(); break;
        }
    },

    bindMain() {
        document.getElementById('nav-norm')?.addEventListener('click', () => {
            this.currentView = 'norm';
            App.navigateTo('settings');
        });
        document.getElementById('nav-notifications')?.addEventListener('click', () => {
            this.currentView = 'notifications';
            App.navigateTo('settings');
        });
        document.getElementById('nav-beverages')?.addEventListener('click', () => {
            this.currentView = 'beverages';
            App.navigateTo('settings');
        });
    },

    bindNorm() {
        const autoToggle = document.getElementById('use-auto');
        const updateNorm = async () => {
            const settings = await db.getSettings();
            const isAuto = document.getElementById('use-auto')?.checked;
            settings.useAutoNorm = isAuto;

            if (isAuto) {
                const w = parseFloat(document.getElementById('weight-input')?.value) || 70;
                const a = parseFloat(document.getElementById('activity-select')?.value) || 1.0;
                settings.weightKg = w;
                settings.activityCoefficient = a;
            } else {
                const f = parseInt(document.getElementById('fixed-norm')?.value) || 2000;
                settings.fixedNormMl = f;
            }

            await db.saveSettings(settings);

            const norm = settings.useAutoNorm
                ? Math.round(settings.weightKg * 30 * settings.activityCoefficient)
                : settings.fixedNormMl;
            const preview = document.getElementById('norm-preview-value');
            if (preview) preview.textContent = `${norm} мл`;
        };

        autoToggle?.addEventListener('change', () => {
            // Re-render to show/hide fields
            updateNorm().then(() => {
                this.currentView = 'norm';
                App.navigateTo('settings');
            });
        });

        ['weight-input', 'activity-select', 'fixed-norm'].forEach(id => {
            document.getElementById(id)?.addEventListener('change', updateNorm);
        });
    },

    bindNotifications() {
        const toggle = document.getElementById('notif-toggle');
        toggle?.addEventListener('change', async () => {
            const settings = await db.getSettings();

            if (toggle.checked) {
                const granted = await NotificationService.requestPermission();
                if (!granted) {
                    toggle.checked = false;
                    settings.notificationsEnabled = false;
                    await db.saveSettings(settings);
                    return;
                }
            }

            settings.notificationsEnabled = toggle.checked;
            await db.saveSettings(settings);

            if (settings.notificationsEnabled) {
                NotificationService.scheduleReminders(
                    settings.notificationIntervalMinutes,
                    settings.activeHoursStart,
                    settings.activeHoursEnd
                );
            } else {
                NotificationService.cancelAll();
            }

            this.currentView = 'notifications';
            App.navigateTo('settings');
        });

        const saveNotifSettings = async () => {
            const settings = await db.getSettings();
            settings.notificationIntervalMinutes = parseInt(document.getElementById('notif-interval')?.value) || 120;
            settings.activeHoursStart = parseInt(document.getElementById('notif-start')?.value) || 8;
            settings.activeHoursEnd = parseInt(document.getElementById('notif-end')?.value) || 22;
            await db.saveSettings(settings);

            if (settings.notificationsEnabled) {
                NotificationService.scheduleReminders(
                    settings.notificationIntervalMinutes,
                    settings.activeHoursStart,
                    settings.activeHoursEnd
                );
            }

            // Update count
            const totalMin = (settings.activeHoursEnd - settings.activeHoursStart) * 60;
            const count = Math.floor(totalMin / settings.notificationIntervalMinutes);
            const el = document.getElementById('notif-count');
            if (el) el.textContent = count;
        };

        ['notif-interval', 'notif-start', 'notif-end'].forEach(id => {
            document.getElementById(id)?.addEventListener('change', saveNotifSettings);
        });
    },

    bindBeverages() {
        // Coefficient editing
        document.querySelectorAll('.bev-edit-coeff').forEach(input => {
            input.addEventListener('change', async () => {
                const bevId = input.dataset.bevId;
                let val = parseFloat(input.value);
                val = Math.min(1, Math.max(-1, val));
                input.value = val;

                const allBevs = await db.getAllBeverages();
                const bev = allBevs.find(b => b.id === bevId);
                if (bev) {
                    bev.coefficient = val;
                    await db.saveBeverage(bev);
                }
            });
        });

        // Delete beverage
        document.querySelectorAll('.bev-delete').forEach(btn => {
            btn.addEventListener('click', async () => {
                await db.deleteBeverage(btn.dataset.bevId);
                this.currentView = 'beverages';
                App.navigateTo('settings');
            });
        });

        // Add beverage
        document.querySelectorAll('.add-bev-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.showAddBeverageDialog(btn.dataset.catId, btn.dataset.catName);
            });
        });

        // Add category
        document.getElementById('add-category-btn')?.addEventListener('click', () => {
            this.showAddCategoryDialog();
        });

        // Reset defaults
        document.getElementById('reset-defaults-btn')?.addEventListener('click', async () => {
            if (confirm('Сбросить все напитки к начальным настройкам?')) {
                await db.resetToDefaults();
                this.currentView = 'beverages';
                App.navigateTo('settings');
            }
        });
    },

    showAddBeverageDialog(categoryId, categoryName) {
        const dialog = document.createElement('div');
        dialog.className = 'dialog-overlay';
        dialog.innerHTML = `
            <div class="dialog-box">
                <h3>Новый напиток</h3>
                <input type="text" id="dlg-bev-name" placeholder="Название">
                <input type="number" id="dlg-bev-coeff" placeholder="Коэффициент (0.8)" value="0.8" step="0.05" min="-1" max="1">
                <div class="dialog-actions">
                    <button class="cancel" id="dlg-cancel">Отмена</button>
                    <button class="confirm" id="dlg-confirm">Добавить</button>
                </div>
            </div>
        `;
        document.body.appendChild(dialog);

        dialog.querySelector('#dlg-cancel').addEventListener('click', () => dialog.remove());
        dialog.querySelector('#dlg-confirm').addEventListener('click', async () => {
            const name = document.getElementById('dlg-bev-name').value.trim();
            const coeff = parseFloat(document.getElementById('dlg-bev-coeff').value) || 0.8;
            if (!name) return;

            await db.saveBeverage({
                id: 'bev-' + generateId(),
                categoryId: categoryId,
                name: name,
                coefficient: Math.min(1, Math.max(-1, coeff)),
            });

            dialog.remove();
            this.currentView = 'beverages';
            App.navigateTo('settings');
        });
    },

    showAddCategoryDialog() {
        const icons = ['💧', '🍵', '☕', '🧃', '🍷', '🥤', '🍺', '🥛', '🍹'];
        const dialog = document.createElement('div');
        dialog.className = 'dialog-overlay';
        dialog.innerHTML = `
            <div class="dialog-box">
                <h3>Новая категория</h3>
                <input type="text" id="dlg-cat-name" placeholder="Название">
                <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:8px 0">
                    ${icons.map((ic, i) => `
                        <button class="icon-pick ${i === 0 ? 'active' : ''}" data-icon="${ic}"
                                style="font-size:24px;background:var(--gray6);border:2px solid ${i === 0 ? 'var(--blue)' : 'transparent'};border-radius:10px;padding:8px;cursor:pointer">${ic}</button>
                    `).join('')}
                </div>
                <div class="dialog-actions">
                    <button class="cancel" id="dlg-cancel">Отмена</button>
                    <button class="confirm" id="dlg-confirm">Добавить</button>
                </div>
            </div>
        `;
        document.body.appendChild(dialog);

        let selectedIcon = icons[0];
        dialog.querySelectorAll('.icon-pick').forEach(btn => {
            btn.addEventListener('click', () => {
                dialog.querySelectorAll('.icon-pick').forEach(b => b.style.borderColor = 'transparent');
                btn.style.borderColor = 'var(--blue)';
                selectedIcon = btn.dataset.icon;
            });
        });

        dialog.querySelector('#dlg-cancel').addEventListener('click', () => dialog.remove());
        dialog.querySelector('#dlg-confirm').addEventListener('click', async () => {
            const name = document.getElementById('dlg-cat-name').value.trim();
            if (!name) return;

            const cats = await db.getCategories();
            const maxOrder = cats.reduce((m, c) => Math.max(m, c.sortOrder), 0);

            await db.saveCategory({
                id: 'cat-' + generateId(),
                name: name,
                icon: selectedIcon,
                sortOrder: maxOrder + 1,
            });

            dialog.remove();
            this.currentView = 'beverages';
            App.navigateTo('settings');
        });
    }
};
