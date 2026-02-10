// IndexedDB Database Layer
const DB_NAME = 'WaterAccountingDB';
const DB_VERSION = 1;

class Database {
    constructor() {
        this.db = null;
    }

    async init() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onupgradeneeded = (e) => {
                const db = e.target.result;

                if (!db.objectStoreNames.contains('categories')) {
                    const catStore = db.createObjectStore('categories', { keyPath: 'id' });
                    catStore.createIndex('sortOrder', 'sortOrder');
                }

                if (!db.objectStoreNames.contains('beverages')) {
                    const bevStore = db.createObjectStore('beverages', { keyPath: 'id' });
                    bevStore.createIndex('categoryId', 'categoryId');
                }

                if (!db.objectStoreNames.contains('intakes')) {
                    const intStore = db.createObjectStore('intakes', { keyPath: 'id' });
                    intStore.createIndex('date', 'date');
                    intStore.createIndex('dailyRecordId', 'dailyRecordId');
                }

                if (!db.objectStoreNames.contains('dailyRecords')) {
                    const dayStore = db.createObjectStore('dailyRecords', { keyPath: 'id' });
                    dayStore.createIndex('date', 'date', { unique: true });
                }

                if (!db.objectStoreNames.contains('settings')) {
                    db.createObjectStore('settings', { keyPath: 'id' });
                }
            };

            request.onsuccess = (e) => {
                this.db = e.target.result;
                resolve();
            };

            request.onerror = (e) => reject(e.target.error);
        });
    }

    // Generic CRUD
    async _getAll(storeName) {
        return new Promise((resolve, reject) => {
            const tx = this.db.transaction(storeName, 'readonly');
            const store = tx.objectStore(storeName);
            const req = store.getAll();
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
    }

    async _get(storeName, id) {
        return new Promise((resolve, reject) => {
            const tx = this.db.transaction(storeName, 'readonly');
            const store = tx.objectStore(storeName);
            const req = store.get(id);
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
    }

    async _put(storeName, data) {
        return new Promise((resolve, reject) => {
            const tx = this.db.transaction(storeName, 'readwrite');
            const store = tx.objectStore(storeName);
            const req = store.put(data);
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
    }

    async _delete(storeName, id) {
        return new Promise((resolve, reject) => {
            const tx = this.db.transaction(storeName, 'readwrite');
            const store = tx.objectStore(storeName);
            const req = store.delete(id);
            req.onsuccess = () => resolve();
            req.onerror = () => reject(req.error);
        });
    }

    async _getAllByIndex(storeName, indexName, value) {
        return new Promise((resolve, reject) => {
            const tx = this.db.transaction(storeName, 'readonly');
            const store = tx.objectStore(storeName);
            const index = store.index(indexName);
            const req = index.getAll(value);
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
    }

    // Categories
    async getCategories() {
        const cats = await this._getAll('categories');
        return cats.sort((a, b) => a.sortOrder - b.sortOrder);
    }

    async saveCategory(cat) { return this._put('categories', cat); }
    async deleteCategory(id) {
        // Delete beverages in this category first
        const beverages = await this.getBeveragesByCategory(id);
        for (const b of beverages) {
            await this._delete('beverages', b.id);
        }
        return this._delete('categories', id);
    }

    // Beverages
    async getBeveragesByCategory(categoryId) {
        return this._getAllByIndex('beverages', 'categoryId', categoryId);
    }

    async getAllBeverages() { return this._getAll('beverages'); }
    async saveBeverage(bev) { return this._put('beverages', bev); }
    async deleteBeverage(id) { return this._delete('beverages', id); }

    // Daily Records
    async getDailyRecord(dateStr) {
        return new Promise((resolve, reject) => {
            const tx = this.db.transaction('dailyRecords', 'readonly');
            const store = tx.objectStore('dailyRecords');
            const index = store.index('date');
            const req = index.get(dateStr);
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = () => reject(req.error);
        });
    }

    async saveDailyRecord(record) { return this._put('dailyRecords', record); }

    async getDailyRecordsForMonth(year, month) {
        const all = await this._getAll('dailyRecords');
        return all.filter(r => {
            const d = new Date(r.date);
            return d.getFullYear() === year && d.getMonth() === month;
        });
    }

    // Intakes
    async getIntakesByDailyRecord(dailyRecordId) {
        return this._getAllByIndex('intakes', 'dailyRecordId', dailyRecordId);
    }

    async saveIntake(intake) { return this._put('intakes', intake); }
    async deleteIntake(id) { return this._delete('intakes', id); }

    // Settings
    async getSettings() {
        const all = await this._getAll('settings');
        return all[0] || null;
    }

    async saveSettings(settings) { return this._put('settings', settings); }

    // Populate defaults
    async populateDefaults() {
        const cats = await this.getCategories();
        if (cats.length > 0) return;

        const categories = [
            { id: 'cat-water', name: 'Вода', icon: '💧', sortOrder: 0 },
            { id: 'cat-tea', name: 'Чай', icon: '🍵', sortOrder: 1 },
            { id: 'cat-coffee', name: 'Кофе', icon: '☕', sortOrder: 2 },
            { id: 'cat-juice', name: 'Соки', icon: '🧃', sortOrder: 3 },
            { id: 'cat-alcohol', name: 'Алкоголь', icon: '🍷', sortOrder: 4 },
        ];

        const beverages = [
            { id: 'bev-1', categoryId: 'cat-water', name: 'Обычная вода', coefficient: 1.0 },
            { id: 'bev-2', categoryId: 'cat-water', name: 'Минеральная вода', coefficient: 1.0 },
            { id: 'bev-3', categoryId: 'cat-water', name: 'Газированная вода', coefficient: 0.9 },

            { id: 'bev-4', categoryId: 'cat-tea', name: 'Чёрный чай', coefficient: 0.85 },
            { id: 'bev-5', categoryId: 'cat-tea', name: 'Зелёный чай', coefficient: 0.85 },
            { id: 'bev-6', categoryId: 'cat-tea', name: 'Травяной чай', coefficient: 0.95 },

            { id: 'bev-7', categoryId: 'cat-coffee', name: 'Эспрессо', coefficient: 0.75 },
            { id: 'bev-8', categoryId: 'cat-coffee', name: 'Американо', coefficient: 0.8 },
            { id: 'bev-9', categoryId: 'cat-coffee', name: 'Капучино', coefficient: 0.8 },
            { id: 'bev-10', categoryId: 'cat-coffee', name: 'Латте', coefficient: 0.85 },

            { id: 'bev-11', categoryId: 'cat-juice', name: 'Апельсиновый сок', coefficient: 0.9 },
            { id: 'bev-12', categoryId: 'cat-juice', name: 'Яблочный сок', coefficient: 0.9 },
            { id: 'bev-13', categoryId: 'cat-juice', name: 'Томатный сок', coefficient: 0.9 },

            { id: 'bev-14', categoryId: 'cat-alcohol', name: 'Пиво', coefficient: -0.1 },
            { id: 'bev-15', categoryId: 'cat-alcohol', name: 'Вино', coefficient: -0.3 },
            { id: 'bev-16', categoryId: 'cat-alcohol', name: 'Крепкие напитки', coefficient: -0.5 },
            { id: 'bev-17', categoryId: 'cat-alcohol', name: 'Коктейль', coefficient: -0.2 },
        ];

        for (const cat of categories) await this.saveCategory(cat);
        for (const bev of beverages) await this.saveBeverage(bev);

        await this.saveSettings({
            id: 'user-settings',
            useAutoNorm: false,
            fixedNormMl: 2000,
            weightKg: 70,
            activityCoefficient: 1.0,
            notificationsEnabled: false,
            notificationIntervalMinutes: 120,
            activeHoursStart: 8,
            activeHoursEnd: 22,
        });
    }

    // Clear all and re-populate
    async resetToDefaults() {
        const stores = ['categories', 'beverages'];
        for (const storeName of stores) {
            const all = await this._getAll(storeName);
            for (const item of all) {
                await this._delete(storeName, item.id);
            }
        }
        // Re-populate only categories and beverages
        const cats = [
            { id: 'cat-water', name: 'Вода', icon: '💧', sortOrder: 0 },
            { id: 'cat-tea', name: 'Чай', icon: '🍵', sortOrder: 1 },
            { id: 'cat-coffee', name: 'Кофе', icon: '☕', sortOrder: 2 },
            { id: 'cat-juice', name: 'Соки', icon: '🧃', sortOrder: 3 },
            { id: 'cat-alcohol', name: 'Алкоголь', icon: '🍷', sortOrder: 4 },
        ];
        const bevs = [
            { id: 'bev-1', categoryId: 'cat-water', name: 'Обычная вода', coefficient: 1.0 },
            { id: 'bev-2', categoryId: 'cat-water', name: 'Минеральная вода', coefficient: 1.0 },
            { id: 'bev-3', categoryId: 'cat-water', name: 'Газированная вода', coefficient: 0.9 },
            { id: 'bev-4', categoryId: 'cat-tea', name: 'Чёрный чай', coefficient: 0.85 },
            { id: 'bev-5', categoryId: 'cat-tea', name: 'Зелёный чай', coefficient: 0.85 },
            { id: 'bev-6', categoryId: 'cat-tea', name: 'Травяной чай', coefficient: 0.95 },
            { id: 'bev-7', categoryId: 'cat-coffee', name: 'Эспрессо', coefficient: 0.75 },
            { id: 'bev-8', categoryId: 'cat-coffee', name: 'Американо', coefficient: 0.8 },
            { id: 'bev-9', categoryId: 'cat-coffee', name: 'Капучино', coefficient: 0.8 },
            { id: 'bev-10', categoryId: 'cat-coffee', name: 'Латте', coefficient: 0.85 },
            { id: 'bev-11', categoryId: 'cat-juice', name: 'Апельсиновый сок', coefficient: 0.9 },
            { id: 'bev-12', categoryId: 'cat-juice', name: 'Яблочный сок', coefficient: 0.9 },
            { id: 'bev-13', categoryId: 'cat-juice', name: 'Томатный сок', coefficient: 0.9 },
            { id: 'bev-14', categoryId: 'cat-alcohol', name: 'Пиво', coefficient: -0.1 },
            { id: 'bev-15', categoryId: 'cat-alcohol', name: 'Вино', coefficient: -0.3 },
            { id: 'bev-16', categoryId: 'cat-alcohol', name: 'Крепкие напитки', coefficient: -0.5 },
            { id: 'bev-17', categoryId: 'cat-alcohol', name: 'Коктейль', coefficient: -0.2 },
        ];
        for (const c of cats) await this.saveCategory(c);
        for (const b of bevs) await this.saveBeverage(b);
    }
}

// Helpers
function todayDateStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

const db = new Database();
