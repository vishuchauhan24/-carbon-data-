// server.js
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const db = require('./database.js');
const multer = require('multer');
const fs = require('fs');
const csv = require('csv-parser');

const upload = multer({ dest: 'uploads/' });
const app = express();
const PORT = 8001;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

app.use(helmet.contentSecurityPolicy({
    directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        "script-src": ["'self'", "cdn.jsdelivr.net"],
        "style-src": ["'self'", "fonts.googleapis.com", "'unsafe-inline'"],
        "font-src": ["'self'", "fonts.gstatic.com"],
    },
}));

// --- API ENDPOINTS ---

// == NATIONAL EMISSIONS (EmissionsData) ==
app.get('/api/emissions', (req, res) => {
    db.all("SELECT * FROM EmissionsData ORDER BY year DESC", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});


app.post('/api/emissions', (req, res) => { const { country, year, emissions, gdp_b_usd } = req.body; db.run(`INSERT INTO EmissionsData (country, year, emissions, gdp_b_usd) VALUES (?, ?, ?, ?)`, [country, year, emissions, gdp_b_usd], function (err) { if (err) return res.status(500).json({ error: err.message }); res.status(201).json({ id: this.lastID }); }); });


app.put('/api/emissions/:id', (req, res) => { const { country, year, emissions, gdp_b_usd } = req.body; db.run(`UPDATE EmissionsData SET country = ?, year = ?, emissions = ?, gdp_b_usd = ? WHERE id = ?`, [country, year, emissions, gdp_b_usd, req.params.id], function (err) { if (err) return res.status(500).json({ error: err.message }); res.json({ message: "Updated" }); }); });



//app.post('/api/emissions', (req, res) => {
//    const { country, year, emissions, gdp_b_usd } = req.body;
//    db.run(`INSERT INTO EmissionsData (country, year, emissions, gdp_b_usd) VALUES (?, ?, ?, ?)`, [country, year, emissions, gdp_b_usd], function (err) {
//        if (err) return res.status(500).json({ error: err.message });
//        res.status(201).json({ id: this.lastID, ...req.body });
//    });
//});
//app.put('/api/emissions/:id', (req, res) => {
//    const { country, year, emissions, gdp_b_usd } = req.body;
//    db.run(`UPDATE EmissionsData SET country = ?, year = ?, emissions = ?, gdp_b_usd = ? WHERE id = ?`, [country, year, emissions, gdp_b_usd, req.params.id], function (err) {
//        if (err) return res.status(500).json({ error: err.message });
//        res.json({ message: "Updated successfully" });
//    });
//});
app.delete('/api/emissions/:id', (req, res) => {
    db.run(`DELETE FROM EmissionsData WHERE id = ?`, req.params.id, function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: "Deleted successfully" });
    });
});

// == POLICY GOALS ==
app.get('/api/policygoals', (req, res) => { db.all("SELECT * FROM PolicyGoals", [], (err, rows) => res.json(rows)); });
app.post('/api/policygoals', (req, res) => { db.run(`INSERT INTO PolicyGoals (text) VALUES (?)`, [req.body.text], function(err) { res.status(201).json({id: this.lastID}); }); });
app.delete('/api/policygoals/:id', (req, res) => { db.run(`DELETE FROM PolicyGoals WHERE id = ?`, req.params.id, function(err) { res.json({message: "Deleted"}); }); });



app.get('/api/emissions/sector-hotspots', (req, res) => {
    // This SQL query uses SUM() and GROUP BY to find the total emissions per sector
    const sql = `
        SELECT industry_sector, SUM(emissions) as total_emissions
        FROM CompanyEmissions
        GROUP BY industry_sector
        ORDER BY total_emissions DESC
        LIMIT 10
    `;
    db.all(sql, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// 2. Endpoint for Country Comparison Chart
app.get('/api/emissions/compare', (req, res) => {
    // Gets a list of countries from the query string, e.g., ?countries=USA,China,India
    const countries = req.query.countries.split(',');
    
    // The WHERE country IN (...) clause allows us to filter by multiple countries
    const sql = `
        SELECT country, year, emissions 
        FROM EmissionsData 
        WHERE country IN (${countries.map(() => '?').join(',')})
        ORDER BY year
    `;

    db.all(sql, countries, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        
        // We process the data to group it by country for easier charting on the frontend
        const groupedData = rows.reduce((acc, row) => {
            if (!acc[row.country]) {
                acc[row.country] = [];
            }
            acc[row.country].push({ year: row.year, emissions: row.emissions });
            return acc;
        }, {});
        
        res.json(groupedData);
    });
});



// == COMPANY EMISSIONS (New) ==
app.get('/api/company-emissions', (req, res) => {
    db.all("SELECT * FROM CompanyEmissions", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});
app.post('/api/company-emissions', (req, res) => {
    const { company_name, industry_sector, year, emissions } = req.body;
    db.run(`INSERT INTO CompanyEmissions (company_name, industry_sector, year, emissions) VALUES (?, ?, ?, ?)`, [company_name, industry_sector, year, emissions], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.status(201).json({ id: this.lastID, ...req.body });
    });
});

// == ANALYTICAL ENDPOINTS (New) ==
// Endpoint for Journalist's "Story Finder"
//app.get('/api/story-finder', (req, res) => {
//    // In a real app, these would be complex queries. Here we simulate the results.
//    const storyPoints = [
//        { title: "Biggest Reducer (YoY)", detail: "Germany decreased emissions by 5% last year." },
//        { title: "Fastest Growing Sector", detail: "Global aviation emissions grew by 8%." },
//        { title: "High Per-Capita Emitter", detail: "Canada has one of the highest per-capita emissions rates." }
//    ];
//    res.json(storyPoints);
//});

app.get('/api/emissions/latest-by-country', (req, res) => {
    // This is a more advanced SQL query to get the latest entry for each country
    const sql = `
        SELECT t1.*
        FROM EmissionsData t1
        INNER JOIN (
            SELECT country, MAX(year) AS max_year
            FROM EmissionsData
            GROUP BY country
        ) t2 ON t1.country = t2.country AND t1.year = t2.max_year
        ORDER BY t1.emissions DESC
        LIMIT 20;
    `;
    db.all(sql, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Endpoint for Corporate "Industry Benchmark"
app.get('/api/benchmark/:sector', (req, res) => {
    const sector = req.params.sector;
    // Calculate the average emissions for a given sector
    db.get("SELECT AVG(emissions) as avg_emissions FROM CompanyEmissions WHERE industry_sector = ?", [sector], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(row);
    });
});

// server.js

// ... (keep all your other code like require statements and other routes)

app.post('/api/emissions/upload-csv', upload.single('csvfile'), (req, res) => {
    const results = [];
    const filePath = req.file.path;

    fs.createReadStream(filePath)
        .pipe(csv())
        .on('data', (data) => {
            // Basic validation for each row
            if (data.country && data.year && data.emissions) {
                results.push(data);
            } else {
                console.warn('Skipping invalid row:', data);
            }
        })
        .on('end', () => {
            if (results.length === 0) {
                fs.unlinkSync(filePath); // Clean up the uploaded file
                return res.status(400).json({ error: "CSV file is empty or contains invalid data." });
            }

            // Use a transaction to ensure all or no records are inserted
            db.serialize(() => {
                db.run("BEGIN TRANSACTION");

                const insert = db.prepare(`INSERT INTO EmissionsData (country, year, emissions, gdp_b_usd) VALUES (?, ?, ?, ?)`);

                results.forEach(row => {
                    // Ensure numeric types are correctly handled
                    const year = parseInt(row.year, 10);
                    const emissions = parseFloat(row.emissions);
                    const gdp = row.gdp_b_usd ? parseFloat(row.gdp_b_usd) : null;

                    if (!isNaN(year) && !isNaN(emissions)) {
                        insert.run(row.country, year, emissions, gdp);
                    }
                });

                insert.finalize((err) => {
                    if (err) {
                        db.run("ROLLBACK");
                        fs.unlinkSync(filePath); // Clean up the file
                        return res.status(500).json({ error: "Failed to finalize batch insert: " + err.message });
                    }

                    db.run("COMMIT", (commitErr) => {
                        fs.unlinkSync(filePath); // Always clean up the file
                        if (commitErr) {
                            return res.status(500).json({ error: "Failed to commit transaction: " + commitErr.message });
                        }
                        res.status(200).json({ message: `${results.length} valid records uploaded successfully.` });
                    });
                });
            });
        })
        .on('error', (error) => {
            fs.unlinkSync(filePath); // Clean up on error
            res.status(500).json({ error: 'Failed to process CSV file: ' + error.message });
        });
});

// ... (keep your app.listen and other endpoints the same)


app.listen(PORT, () => {
    console.log(`Server is running at http://localhost:${PORT}`);
});
