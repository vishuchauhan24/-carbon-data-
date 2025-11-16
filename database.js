// database.js
const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./emissions.db', (err) => {
    if (err) console.error("Error opening database " + err.message);
    else console.log("Database connected successfully.");
});

// Added a GDP column for correlation analysis
const createEmissionsTable = `
    CREATE TABLE IF NOT EXISTS EmissionsData (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        country TEXT NOT NULL,
        year INTEGER NOT NULL,
        emissions REAL NOT NULL,
        gdp_b_usd REAL 
    );
`;

const createGoalsTable = `
    CREATE TABLE IF NOT EXISTS PolicyGoals (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        text TEXT NOT NULL
    );
`;

// New table for company-specific data
const createCompanyTable = `
    CREATE TABLE IF NOT EXISTS CompanyEmissions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        company_name TEXT NOT NULL,
        industry_sector TEXT NOT NULL,
        year INTEGER NOT NULL,
        emissions REAL NOT NULL
    );
`;

db.serialize(() => {
    db.run(createEmissionsTable, (err) => {
        if (err) console.error("Error creating EmissionsData table:", err.message);
    });
    db.run(createGoalsTable, (err) => {
        if (err) console.error("Error creating PolicyGoals table:", err.message);
    });
    db.run(createCompanyTable, (err) => {
        if (err) console.error("Error creating CompanyEmissions table:", err.message);
    });
    console.log("All tables are ready.");
});

module.exports = db;