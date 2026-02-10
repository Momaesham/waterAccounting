// Add Intake Flow
const AddIntake = {
    selectedCategory: null,
    selectedBeverage: null,
    volumeMl: 250,

    open() {
        this.selectedCategory = null;
        this.selectedBeverage = null;
        this.volumeMl = 250;
        this.showCategoryPicker();
    },

    async showCategoryPicker() {
        const categories = await db.getCategories();
        let html = `
            <div class="modal-header">
                <button class="modal-close" id="modal-cancel">Отмена</button>
                <h2>Добавить напиток</h2>
                <div style="width:60px"></div>
            </div>
            <div style="padding:16px 0">
                <div class="section-title">Выберите категорию</div>
                <div class="category-grid">
        `;

        for (const cat of categories) {
            html += `
                <button class="category-card" data-id="${cat.id}">
                    <span class="icon">${cat.icon}</span>
                    <span class="name">${cat.name}</span>
                </button>
            `;
        }

        html += `</div></div>`;
        this.showModal(html);

        document.getElementById('modal-cancel').addEventListener('click', () => this.closeModal());
        document.querySelectorAll('.category-card').forEach(card => {
            card.addEventListener('click', async () => {
                const catId = card.dataset.id;
                const categories = await db.getCategories();
                this.selectedCategory = categories.find(c => c.id === catId);
                this.showBeveragePicker();
            });
        });
    },

    async showBeveragePicker() {
        const beverages = await db.getBeveragesByCategory(this.selectedCategory.id);
        beverages.sort((a, b) => a.name.localeCompare(b.name));

        let html = `
            <div class="modal-header">
                <button class="modal-close" id="modal-back">← Назад</button>
                <h2>${this.selectedCategory.name}</h2>
                <div style="width:60px"></div>
            </div>
            <div class="card" style="margin:16px">
        `;

        for (const bev of beverages) {
            const isNeg = bev.coefficient < 0;
            html += `
                <button class="beverage-item" data-id="${bev.id}">
                    <span class="beverage-name">${bev.name}</span>
                    <span class="coefficient-badge ${isNeg ? 'negative' : 'positive'}">×${bev.coefficient.toFixed(2)}</span>
                    <span class="chevron">›</span>
                </button>
            `;
        }

        html += `</div>`;
        this.showModal(html);

        document.getElementById('modal-back').addEventListener('click', () => this.showCategoryPicker());
        document.querySelectorAll('.beverage-item').forEach(item => {
            item.addEventListener('click', async () => {
                const beverages = await db.getBeveragesByCategory(this.selectedCategory.id);
                this.selectedBeverage = beverages.find(b => b.id === item.dataset.id);
                this.showVolumeInput();
            });
        });
    },

    showVolumeInput() {
        const bev = this.selectedBeverage;
        const quickVolumes = [100, 150, 200, 250, 330, 500];
        const equiv = this.volumeMl * bev.coefficient;
        const isNeg = equiv < 0;

        let html = `
            <div class="modal-header">
                <button class="modal-close" id="modal-back">← Назад</button>
                <h2>Объём</h2>
                <div style="width:60px"></div>
            </div>
            <div class="volume-section">
                <div class="volume-beverage-name">${bev.name}</div>
                <span class="coefficient-badge ${bev.coefficient < 0 ? 'negative' : 'positive'}">×${bev.coefficient.toFixed(2)}</span>

                <div class="volume-input-wrap">
                    <label>Объём (мл)</label>
                    <input type="number" class="volume-input" id="volume-input" value="${this.volumeMl}" inputmode="numeric" pattern="[0-9]*">
                </div>

                <div class="quick-volumes">
                    ${quickVolumes.map(v => `
                        <button class="quick-btn ${v === this.volumeMl ? 'active' : ''}" data-vol="${v}">${v}</button>
                    `).join('')}
                </div>

                <div class="equivalent-display">
                    <div class="equivalent-label">Вклад в водный баланс</div>
                    <div class="equivalent-value ${isNeg ? 'negative' : 'positive'}" id="equiv-value">
                        ${equiv >= 0 ? '+' : ''}${Math.round(equiv)} мл
                    </div>
                </div>

                <button class="btn-primary" id="btn-save-intake" style="width:100%;margin:0">Добавить</button>
            </div>
        `;

        this.showModal(html);

        document.getElementById('modal-back').addEventListener('click', () => this.showBeveragePicker());

        const volInput = document.getElementById('volume-input');
        const equivEl = document.getElementById('equiv-value');

        const updateEquiv = () => {
            const vol = parseInt(volInput.value) || 0;
            this.volumeMl = vol;
            const eq = vol * bev.coefficient;
            const neg = eq < 0;
            equivEl.textContent = `${eq >= 0 ? '+' : ''}${Math.round(eq)} мл`;
            equivEl.className = `equivalent-value ${neg ? 'negative' : 'positive'}`;

            document.querySelectorAll('.quick-btn').forEach(b => {
                b.classList.toggle('active', parseInt(b.dataset.vol) === vol);
            });
        };

        volInput.addEventListener('input', updateEquiv);

        document.querySelectorAll('.quick-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                volInput.value = btn.dataset.vol;
                this.volumeMl = parseInt(btn.dataset.vol);
                updateEquiv();
            });
        });

        document.getElementById('btn-save-intake').addEventListener('click', () => this.save());
    },

    async save() {
        const bev = this.selectedBeverage;
        const cat = this.selectedCategory;
        if (!bev || !cat || this.volumeMl <= 0) return;

        const waterEquiv = this.volumeMl * bev.coefficient;

        const intake = {
            id: 'int-' + generateId(),
            dailyRecordId: 'dr-' + todayDateStr(),
            date: todayDateStr(),
            timestamp: Date.now(),
            volumeMl: this.volumeMl,
            hydrationCoefficient: bev.coefficient,
            waterEquivalentMl: waterEquiv,
            beverageName: bev.name,
            categoryName: cat.name,
            categoryIcon: cat.icon,
            beverageId: bev.id,
        };

        await db.saveIntake(intake);

        // Update daily record
        let record = await db.getDailyRecord(todayDateStr());
        const settings = await db.getSettings();
        const normMl = settings.useAutoNorm
            ? Math.round(settings.weightKg * 30 * settings.activityCoefficient)
            : settings.fixedNormMl;

        if (!record) {
            record = {
                id: 'dr-' + todayDateStr(),
                date: todayDateStr(),
                targetMl: normMl,
                totalWaterEquivalentMl: 0,
            };
        }

        record.totalWaterEquivalentMl += waterEquiv;
        await db.saveDailyRecord(record);

        this.closeModal();
        App.navigateTo('dashboard');
    },

    showModal(html) {
        const overlay = document.getElementById('modal-overlay');
        const content = document.getElementById('modal-content');
        content.innerHTML = html;
        overlay.classList.remove('hidden');
    },

    closeModal() {
        document.getElementById('modal-overlay').classList.add('hidden');
    }
};
