// Notification Service for PWA
const NotificationService = {
    timers: [],

    async requestPermission() {
        if (!('Notification' in window)) return false;
        if (Notification.permission === 'granted') return true;
        const result = await Notification.requestPermission();
        return result === 'granted';
    },

    isSupported() {
        return 'Notification' in window;
    },

    getPermissionStatus() {
        if (!('Notification' in window)) return 'unsupported';
        return Notification.permission; // 'granted', 'denied', 'default'
    },

    scheduleReminders(intervalMinutes, startHour, endHour) {
        this.cancelAll();

        if (!('Notification' in window) || Notification.permission !== 'granted') return;

        const messages = [
            'Время выпить воды!',
            'Не забывайте пить воду!',
            'Стакан воды повысит вашу энергию.',
            'Поддерживайте водный баланс!',
            'Пора сделать глоток воды!',
        ];

        const checkAndNotify = () => {
            const now = new Date();
            const currentHour = now.getHours();
            const currentMinute = now.getMinutes();

            if (currentHour >= startHour && currentHour < endHour) {
                const msg = messages[Math.floor(Math.random() * messages.length)];
                new Notification('Водный баланс', {
                    body: msg,
                    icon: 'icons/icon-192.png',
                    badge: 'icons/icon-192.png',
                });
            }
        };

        // Set interval
        const intervalMs = intervalMinutes * 60 * 1000;
        const timerId = setInterval(checkAndNotify, intervalMs);
        this.timers.push(timerId);
    },

    cancelAll() {
        this.timers.forEach(id => clearInterval(id));
        this.timers = [];
    }
};
