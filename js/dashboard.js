// Dashboard View
const Dashboard = {
    async render() {
        const settings = await db.getSettings();
        const normMl = settings.useAutoNorm
            ? Math.round(settings.weightKg * 30 * settings.activityCoefficient)
            : settings.fixedNormMl;

        const dateStr = todayDateStr();
        let record = await db.getDailyRecord(dateStr);

        if (!record) {
            record = {
                id: 'dr-' + dateStr,
                date: dateStr,
                targetMl: normMl,
                totalWaterEquivalentMl: 0,
            };
            await db.saveDailyRecord(record);
        }

        const intakes = await db.getIntakesByDailyRecord(record.id);
        intakes.sort((a, b) => b.timestamp - a.timestamp);

        const currentMl = Math.max(0, record.totalWaterEquivalentMl);
        const progress = Math.min(Math.max(record.totalWaterEquivalentMl / record.targetMl, 0), 1);
        const percent = Math.round(progress * 100);
        const isComplete = percent >= 100;

        // SVG progress ring
        const radius = 90;
        const circumference = 2 * Math.PI * radius;
        const offset = circumference * (1 - progress);

        let html = `
            <div class="progress-ring-container">
                <div class="progress-ring-wrap">
                    <svg viewBox="0 0 220 220">
                        <circle class="progress-ring-bg" cx="110" cy="110" r="${radius}"/>
                        <circle class="progress-ring-fill ${isComplete ? 'complete' : ''}"
                            cx="110" cy="110" r="${radius}"
                            stroke-dasharray="${circumference}"
                            stroke-dashoffset="${offset}"/>
                    </svg>
                    <div class="progress-ring-text">
                        <div class="amount">${Math.round(currentMl)}</div>
                        <div class="target">из ${record.targetMl} мл</div>
                        <div class="percent ${isComplete ? 'complete' : ''}">${percent}%</div>
                    </div>
                </div>
            </div>

            <button class="btn-primary" id="btn-add-drink">
                <span style="font-size:20px">+</span> Добавить напиток
            </button>

            <div class="section-title" style="margin-top:8px">Сегодня</div>
        `;

        if (intakes.length === 0) {
            html += `<div class="empty-state">Пока ничего не добавлено</div>`;
        } else {
            html += `<div class="card">`;
            for (const intake of intakes) {
                const isNeg = intake.waterEquivalentMl < 0;
                const equivText = intake.waterEquivalentMl >= 0
                    ? `+${Math.round(intake.waterEquivalentMl)}`
                    : `${Math.round(intake.waterEquivalentMl)}`;
                const time = new Date(intake.timestamp);
                const timeStr = `${String(time.getHours()).padStart(2,'0')}:${String(time.getMinutes()).padStart(2,'0')}`;

                html += `
                    <div class="intake-row">
                        <div class="intake-icon">${intake.categoryIcon || '💧'}</div>
                        <div class="intake-info">
                            <div class="intake-name">${intake.beverageName}</div>
                            <div class="intake-time">${timeStr}</div>
                        </div>
                        <div class="intake-values">
                            <div class="intake-volume">${intake.volumeMl} мл</div>
                            <div class="intake-equivalent ${isNeg ? 'negative' : ''}">${equivText} мл</div>
                        </div>
                        <button class="intake-delete" data-id="${intake.id}" data-equiv="${intake.waterEquivalentMl}">✕</button>
                    </div>
                `;
            }
            html += `</div>`;
        }

        return html;
    },

    bind() {
        const addBtn = document.getElementById('btn-add-drink');
        if (addBtn) {
            addBtn.addEventListener('click', () => AddIntake.open());
        }

        document.querySelectorAll('.intake-delete').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const id = e.currentTarget.dataset.id;
                const equiv = parseFloat(e.currentTarget.dataset.equiv);
                await this.deleteIntake(id, equiv);
            });
        });
    },

    async deleteIntake(intakeId, equivalentMl) {
        const dateStr = todayDateStr();
        const record = await db.getDailyRecord(dateStr);
        if (record) {
            record.totalWaterEquivalentMl -= equivalentMl;
            await db.saveDailyRecord(record);
        }
        await db.deleteIntake(intakeId);
        App.navigateTo('dashboard');
    }
};
