// Main App Controller
const App = {
    currentTab: 'dashboard',

    async init() {
        await db.init();
        await db.populateDefaults();
        this.bindTabs();
        this.navigateTo('dashboard');
        this.registerServiceWorker();
        this.initNotifications();
    },

    bindTabs() {
        document.querySelectorAll('.tab-item').forEach(tab => {
            tab.addEventListener('click', () => {
                const target = tab.dataset.tab;
                // Reset settings sub-view when switching to settings tab
                if (target === 'settings') {
                    Settings.currentView = 'main';
                }
                this.navigateTo(target);
            });
        });

        // Close modal on overlay click
        document.getElementById('modal-overlay').addEventListener('click', (e) => {
            if (e.target === e.currentTarget) {
                AddIntake.closeModal();
            }
        });
    },

    async navigateTo(tab) {
        this.currentTab = tab;

        // Update tab bar
        document.querySelectorAll('.tab-item').forEach(t => {
            t.classList.toggle('active', t.dataset.tab === tab);
        });

        // Update header
        const titles = {
            dashboard: 'Водный баланс',
            statistics: 'Статистика',
            settings: 'Настройки',
        };

        let headerTitle = titles[tab] || '';
        let headerLeft = '';
        let headerRight = '';

        // Settings sub-navigation
        if (tab === 'settings' && Settings.currentView !== 'main') {
            const subTitles = {
                norm: 'Норма воды',
                notifications: 'Уведомления',
                beverages: 'Напитки',
            };
            headerTitle = subTitles[Settings.currentView] || 'Настройки';
            headerLeft = `<button class="header-btn" id="settings-back">‹ Назад</button>`;
        }

        document.getElementById('header-title').textContent = headerTitle;
        document.getElementById('header-left').innerHTML = headerLeft;
        document.getElementById('header-right').innerHTML = headerRight;

        // Render content
        const content = document.getElementById('app-content');
        let html = '';

        switch (tab) {
            case 'dashboard':
                html = await Dashboard.render();
                break;
            case 'statistics':
                html = await Statistics.render();
                break;
            case 'settings':
                html = await Settings.render();
                break;
        }

        content.innerHTML = html;
        content.scrollTop = 0;

        // Bind events
        switch (tab) {
            case 'dashboard': Dashboard.bind(); break;
            case 'statistics': Statistics.bind(); break;
            case 'settings': Settings.bind(); break;
        }

        // Settings back button
        document.getElementById('settings-back')?.addEventListener('click', () => {
            Settings.currentView = 'main';
            this.navigateTo('settings');
        });
    },

    registerServiceWorker() {
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('./sw.js').catch(() => {});
        }
    },

    async initNotifications() {
        const settings = await db.getSettings();
        if (settings && settings.notificationsEnabled) {
            const granted = await NotificationService.requestPermission();
            if (granted) {
                NotificationService.scheduleReminders(
                    settings.notificationIntervalMinutes,
                    settings.activeHoursStart,
                    settings.activeHoursEnd
                );
            }
        }
    }
};

// Start
document.addEventListener('DOMContentLoaded', () => App.init());
