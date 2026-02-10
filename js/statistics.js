// Statistics View
const Statistics = {
    currentYear: new Date().getFullYear(),
    currentMonth: new Date().getMonth(),

    async render() {
        const records = await db.getDailyRecordsForMonth(this.currentYear, this.currentMonth);
        const monthDate = new Date(this.currentYear, this.currentMonth, 1);

        // Month name
        const monthNames = [
            'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
            'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'
        ];
        const monthName = `${monthNames[this.currentMonth]} ${this.currentYear}`;

        // Calendar data
        const daysInMonth = new Date(this.currentYear, this.currentMonth + 1, 0).getDate();
        // Monday-based: Mon=0 ... Sun=6
        const firstWeekday = (new Date(this.currentYear, this.currentMonth, 1).getDay() + 6) % 7;

        const today = new Date();
        const isCurrentMonth = today.getFullYear() === this.currentYear && today.getMonth() === this.currentMonth;
        const todayDay = today.getDate();

        // Build record map by day
        const recordMap = {};
        for (const r of records) {
            const d = new Date(r.date);
            recordMap[d.getDate()] = r;
        }

        // Stats
        const tracked = records.length;
        const avg = tracked > 0
            ? records.reduce((sum, r) => sum + Math.max(0, r.totalWaterEquivalentMl), 0) / tracked
            : 0;
        const normDays = records.filter(r => r.totalWaterEquivalentMl >= r.targetMl).length;
        const best = tracked > 0
            ? Math.max(...records.map(r => r.totalWaterEquivalentMl))
            : 0;

        let html = `
            <div class="month-selector">
                <button id="prev-month">‹</button>
                <span class="month-name">${monthName}</span>
                <button id="next-month">›</button>
            </div>

            <div class="calendar-grid">
                <div class="calendar-weekdays">
                    <span>Пн</span><span>Вт</span><span>Ср</span><span>Чт</span><span>Пт</span><span>Сб</span><span>Вс</span>
                </div>
                <div class="calendar-days">
        `;

        // Empty cells before first day
        for (let i = 0; i < firstWeekday; i++) {
            html += `<div class="calendar-day empty"></div>`;
        }

        // Day cells
        for (let day = 1; day <= daysInMonth; day++) {
            const record = recordMap[day];
            const isTodayCell = isCurrentMonth && day === todayDay;
            let cls = 'no-data';

            if (record) {
                const pct = record.targetMl > 0
                    ? (record.totalWaterEquivalentMl / record.targetMl) * 100
                    : 0;
                if (pct >= 100) cls = 'full';
                else if (pct >= 50) cls = 'medium';
                else if (pct > 0) cls = 'low';
            }

            html += `<div class="calendar-day ${cls} ${isTodayCell ? 'today' : ''}">${day}</div>`;
        }

        html += `
                </div>
            </div>

            <div class="legend">
                <div class="legend-item"><div class="legend-dot" style="background:var(--gray5)"></div>Нет</div>
                <div class="legend-item"><div class="legend-dot" style="background:rgba(0,122,255,0.25)"></div>&lt;50%</div>
                <div class="legend-item"><div class="legend-dot" style="background:rgba(0,122,255,0.5)"></div>50-99%</div>
                <div class="legend-item"><div class="legend-dot" style="background:var(--green)"></div>100%</div>
            </div>

            <div class="stats-grid">
                <div class="stat-card">
                    <div class="stat-header">
                        <span class="stat-icon">📊</span>
                        <span class="stat-title">Среднее</span>
                    </div>
                    <div class="stat-value">${Math.round(avg)}</div>
                    <div class="stat-unit">мл / день</div>
                </div>
                <div class="stat-card">
                    <div class="stat-header">
                        <span class="stat-icon">✅</span>
                        <span class="stat-title">Норма</span>
                    </div>
                    <div class="stat-value">${normDays}</div>
                    <div class="stat-unit">из ${tracked} дней</div>
                </div>
                <div class="stat-card">
                    <div class="stat-header">
                        <span class="stat-icon">⭐</span>
                        <span class="stat-title">Лучший день</span>
                    </div>
                    <div class="stat-value">${Math.round(Math.max(0, best))}</div>
                    <div class="stat-unit">мл</div>
                </div>
                <div class="stat-card">
                    <div class="stat-header">
                        <span class="stat-icon">📅</span>
                        <span class="stat-title">Дней учёта</span>
                    </div>
                    <div class="stat-value">${tracked}</div>
                    <div class="stat-unit">дней</div>
                </div>
            </div>
        `;

        return html;
    },

    bind() {
        document.getElementById('prev-month')?.addEventListener('click', () => {
            this.currentMonth--;
            if (this.currentMonth < 0) {
                this.currentMonth = 11;
                this.currentYear--;
            }
            App.navigateTo('statistics');
        });

        document.getElementById('next-month')?.addEventListener('click', () => {
            this.currentMonth++;
            if (this.currentMonth > 11) {
                this.currentMonth = 0;
                this.currentYear++;
            }
            App.navigateTo('statistics');
        });
    }
};
