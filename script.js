``// public/script.js
document.addEventListener('DOMContentLoaded', () => {

    let selectedRecordId = null;
    let localEmissionsData = [];

    // --- DOM ELEMENT SELECTION ---
    const userSelectionScreen = document.getElementById('user-selection-screen');
    const userRoleSelector = document.getElementById('user-role-selector');
    const proceedBtn = document.getElementById('proceed-btn');
    const dashboards = {
        policymaker: document.getElementById('policymaker-dashboard'),
        researcher: document.getElementById('researcher-dashboard'),
        corporate: document.getElementById('corporate-dashboard'),
        journalist: document.getElementById('journalist-dashboard'),
        public: document.getElementById('public-dashboard')
    };
    
    // --- GENERIC HELPER FUNCTIONS ---
    const destroyActiveChart = (canvasId) => {
        const chartCanvas = document.getElementById(canvasId);
        if (chartCanvas && Chart.getChart(chartCanvas)) {
            Chart.getChart(chartCanvas).destroy();
        }
    };

    const generateRandomColor = () => `rgba(${Math.floor(Math.random()*255)}, ${Math.floor(Math.random()*255)}, ${Math.floor(Math.random()*255)}, 0.7)`;

    // --- POLICYMAKER FUNCTIONS ---
    const fetchAndRenderPolicyGoals = async () => {
        const response = await fetch('/api/policygoals');
        const goals = await response.json();
        const list = document.getElementById('policy-list');
        list.innerHTML = '';
        goals.forEach(goal => {
            list.innerHTML += `
                <div class="list-item" data-id="${goal.id}">
                    <span>${goal.text}</span>
                    <div>
                        <button class="icon-btn danger" onclick="deletePolicyGoal(${goal.id})">🗑️ Delete</button>
                    </div>
                </div>
            `;
        });
    };
    
    window.deletePolicyGoal = async (id) => {
        await fetch(`/api/policygoals/${id}`, { method: 'DELETE' });
        fetchAndRenderPolicyGoals();
    };

    const fetchAndRenderSectorHotspots = async () => {
        const response = await fetch('/api/emissions/sector-hotspots');
        const data = await response.json();
        
        const labels = data.map(d => d.industry_sector);
        const values = data.map(d => d.total_emissions);

        destroyActiveChart('policymaker-sector-chart');
        const ctx = document.getElementById('policymaker-sector-chart').getContext('2d');
        new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Total Emissions',
                    data: values,
                    backgroundColor: ['#003f5c', '#58508d', '#bc5090', '#ff6361', '#ffa600']
                }]
            },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'top' } } }
        });
    };

    // --- RESEARCHER FUNCTIONS ---
    const fetchAndRenderEmissionsTable = async () => {
        const response = await fetch('/api/emissions');
        const records = await response.json();
        const tbody = document.querySelector('#emissions-table tbody');
        tbody.innerHTML = '';
        records.forEach(rec => {
            tbody.innerHTML += `
                <tr data-id="${rec.id}">
                    <td>${rec.country}</td>
                    <td>${rec.year}</td>
                    <td>${rec.emissions}</td>
                    <td>${rec.gdp_b_usd || 'N/A'}</td>
                    <td>
                        <button class="icon-btn" onclick="handleEditClick(${rec.id})">✏️ Edit</button>
                        <button class="icon-btn danger" onclick="deleteEmissionRecord(${rec.id})">🗑️ Delete</button>
                    </td>
                </tr>
            `;
        });
    };

    const fetchRecordForEdit = async (id) => {
        const response = await fetch('/api/emissions');
        const records = await response.json();
        return records.find(rec => rec.id === id);
    };

    window.handleEditClick = async (id) => {
        const record = await fetchRecordForEdit(id);
        if (record) {
            selectedRecordId = id;
            document.getElementById('record-id').value = record.id;
            document.getElementById('data-country').value = record.country;
            document.getElementById('data-year').value = record.year;
            document.getElementById('data-emissions').value = record.emissions;
            document.getElementById('data-gdp').value = record.gdp_b_usd || '';
            document.getElementById('data-submit-btn').textContent = '💾 Update Record';
        }
    };

    window.deleteEmissionRecord = async (id) => {
        await fetch(`/api/emissions/${id}`, { method: 'DELETE' });
        fetchAndRenderEmissionsTable();
    };

    const clearDataForm = () => {
        document.getElementById('data-form').reset();
        selectedRecordId = null;
        document.getElementById('data-submit-btn').textContent = '➕ Add New Record';
    };

    const renderGdpVsEmissionsChart = async () => {
        const response = await fetch('/api/emissions');
        const records = await response.json();

        const dataPoints = records.filter(r => r.gdp_b_usd && r.emissions).map(r => ({
            x: r.gdp_b_usd,
            y: r.emissions,
            label: `${r.country} (${r.year})`
        }));

        destroyActiveChart('researcher-gdp-chart');
        const ctx = document.getElementById('researcher-gdp-chart').getContext('2d');
        new Chart(ctx, {
            type: 'scatter',
            data: {
                datasets: [{
                    label: 'GDP vs Emissions',
                    data: dataPoints,
                    backgroundColor: 'rgba(188, 80, 144, 0.7)'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    x: { title: { display: true, text: 'GDP ($B USD)' } },
                    y: { title: { display: true, text: 'Emissions (MTCO2e)' } }
                },
                plugins: {
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return context.raw.label || '';
                            }
                        }
                    }
                }
            }
        });
    };

    // --- CORPORATE FUNCTIONS ---
    const fetchAndRenderCompanyTable = async () => {
        const response = await fetch('/api/company-emissions');
        const records = await response.json();
        const tbody = document.querySelector('#company-table tbody');
        tbody.innerHTML = '';
        records.forEach(rec => {
            tbody.innerHTML += `<tr><td>${rec.company_name}</td><td>${rec.industry_sector}</td><td>${rec.year}</td><td>${rec.emissions}</td></tr>`;
        });
    };
    
    const fetchAndDisplayBenchmark = async (sector) => {
        if (!sector) return;
        const response = await fetch(`/api/benchmark/${sector}`);
        const result = await response.json();
        const display = document.getElementById('benchmark-display');
        if(result && result.avg_emissions) {
            display.innerHTML = `<div class="kpi-card"><h4>Avg. Emissions for ${sector}</h4><span class="kpi-value">${result.avg_emissions.toFixed(2)}</span></div>`;
        } else {
            display.innerHTML = `<p>No benchmark data available for this sector.</p>`;
        }
    };

    // --- JOURNALIST FUNCTIONS ---
    const fetchAndRenderStoryFinder = async () => {
        const response = await fetch('/api/story-finder');
        const stories = await response.json();
        const list = document.getElementById('story-finder-list');
        list.innerHTML = '';
        stories.forEach(story => {
            list.innerHTML += `<div class="list-item"><span>${story.title}</span><small>${story.detail}</small></div>`;
        });
    };
    
    const populateJournalistCountrySelect = async () => {
        const response = await fetch('/api/emissions');
        const records = await response.json();
        const countries = [...new Set(records.map(r => r.country))].sort();
        const select = document.getElementById('viz-country-select');
        select.innerHTML = ''; // Clear previous options
        countries.forEach(c => select.innerHTML += `<option value="${c}">${c}</option>`);
    };

    // --- PUBLIC FUNCTIONS ---
    const fetchAndRenderPublicChart = async () => {
        const response = await fetch('/api/emissions/latest-by-country');
        const records = await response.json();
        if (records.length === 0) return;

        const labels = records.map(r => r.country);
        const data = records.map(r => r.emissions);
        
        destroyActiveChart('public-chart');
        const ctx = document.getElementById('public-chart').getContext('2d');
        new Chart(ctx, {
            type: 'bar',
            data: {
                labels,
                datasets: [{
                    label: `Latest Emissions Report (MTCO2e)`,
                    data,
                    backgroundColor: 'rgba(10, 147, 150, 0.8)'
                }]
            },
            options: { responsive: true, plugins: { legend: { display: false } } }
        });
    };
    
    const calculateFootprint = (travel, energy) => {
        const travelFactor = 0.21; // kg CO2 per km
        const energyFactor = 0.82; // kg CO2 per kWh
        const yearlyFootprint = ((travel * 52) * travelFactor) + ((energy * 12) * energyFactor);
        return (yearlyFootprint / 1000).toFixed(2); // in Tonnes CO2
    };

    // --- EVENT LISTENERS ---
    proceedBtn.addEventListener('click', () => {
        const selectedRole = userRoleSelector.value;
        if (!selectedRole) { alert('Please select a role.'); return; }

        userSelectionScreen.style.display = 'none';
        dashboards[selectedRole].classList.add('active-screen');

        switch (selectedRole) {
            case 'policymaker':
                fetchAndRenderPolicyGoals();
                fetchAndRenderSectorHotspots();
                break;
            case 'researcher':
                fetchAndRenderEmissionsTable();
                renderGdpVsEmissionsChart();
                break;
            case 'corporate':
                fetchAndRenderCompanyTable();
                fetchAndDisplayBenchmark(document.getElementById('company-sector').value);
                break;
            case 'journalist':
                fetchAndRenderStoryFinder();
                populateJournalistCountrySelect();
                break;
            case 'public':
                fetchAndRenderPublicChart();
                break;
        }
    });

    document.getElementById('policy-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const input = document.getElementById('policy-text');
        await fetch('/api/policygoals', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: input.value })
        });
        fetchAndRenderPolicyGoals();
        input.value = '';
    });

    document.getElementById('country-comparison-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const input = document.getElementById('country-comparison-input');
        const countries = input.value;
        if (!countries) return;

        const response = await fetch(`/api/emissions/compare?countries=${countries}`);
        const data = await response.json();

        const datasets = Object.keys(data).map(country => {
            const color = generateRandomColor();
            return {
                label: country,
                data: data[country].map(d => ({ x: d.year, y: d.emissions })),
                borderColor: color,
                backgroundColor: color,
                fill: false,
                tension: 0.1
            }
        });

        destroyActiveChart('policymaker-comparison-chart');
        const ctx = document.getElementById('policymaker-comparison-chart').getContext('2d');
        new Chart(ctx, {
            type: 'line',
            data: { datasets: datasets },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: { x: { type: 'linear', position: 'bottom', title: { display: true, text: 'Year' } } }
            }
        });
    });

    document.getElementById('data-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const record = {
            country: document.getElementById('data-country').value,
            year: parseInt(document.getElementById('data-year').value),
            emissions: parseFloat(document.getElementById('data-emissions').value),
            gdp_b_usd: parseFloat(document.getElementById('data-gdp').value) || null
        };
        
        if (selectedRecordId) {
            await fetch(`/api/emissions/${selectedRecordId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(record)
            });
        } else {
            await fetch('/api/emissions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(record)
            });
        }
        fetchAndRenderEmissionsTable();
        renderGdpVsEmissionsChart(); // Re-render chart after data changes
        clearDataForm();
    });
    
    document.getElementById('data-clear-btn').addEventListener('click', clearDataForm);

    document.getElementById('company-data-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const record = {
            company_name: document.getElementById('company-name').value,
            industry_sector: document.getElementById('company-sector').value,
            year: parseInt(document.getElementById('company-year').value),
            emissions: parseFloat(document.getElementById('company-emissions').value)
        };
        await fetch('/api/company-emissions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(record)
        });
        fetchAndRenderCompanyTable();
        fetchAndDisplayBenchmark(record.industry_sector);
    });
    
    document.getElementById('viz-builder-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const country = document.getElementById('viz-country-select').value;
        const response = await fetch('/api/emissions');
        const records = await response.json();
        const countryData = records.filter(r => r.country === country).sort((a,b) => a.year - b.year);
        
        destroyActiveChart('journalist-chart');
        const ctx = document.getElementById('journalist-chart').getContext('2d');
        new Chart(ctx, {
            type: 'line',
            data: {
                labels: countryData.map(r => r.year),
                datasets: [{ label: `${country} Emissions (MTCO2e)`, data: countryData.map(r => r.emissions), fill: false, borderColor: 'var(--accent-color)', tension: 0.1 }]
            }
        });
        document.getElementById('embed-snippet').value = `<iframe src="http://localhost:8001/embed/chart?country=${country}" width="600" height="400"></iframe>`;
    });

    document.getElementById('calculator-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const travel = document.getElementById('calc-travel').value;
        const energy = document.getElementById('calc-energy').value;
        const result = calculateFootprint(travel, energy);
        document.getElementById('calculator-result').innerHTML = `Your estimated annual footprint is: <strong>${result} Tonnes CO₂e</strong>`;
    });
    
    document.getElementById('bulk-upload-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fileInput = document.getElementById('csv-file-input');
        if (fileInput.files.length === 0) {
            return alert('Please select a CSV file to upload.');
        }
        const formData = new FormData();
        formData.append('csvfile', fileInput.files[0]);
        try {
            const response = await fetch('/api/emissions/upload-csv', {
                method: 'POST',
                body: formData
            });
            const result = await response.json();
            if (response.ok) {
                alert(result.message);
                await fetchAndRenderEmissionsTable();
                renderGdpVsEmissionsChart();
            } else {
                throw new Error(result.error);
            }
        } catch (error) {
            alert('Error uploading file: ' + error.message);
        }
    });


    document.getElementById('generate-report-btn').addEventListener('click', () => alert('Generating PDF report... (Simulated)'));
   // document.getElementById('bulk-upload-btn').addEventListener('click', () => alert('Opening file dialog for CSV upload... (Simulated)'));
    document.getElementById('export-csv-btn').addEventListener('click', () => alert('Downloading data as CSV... (Simulated)'));
});
