const fs = require('fs');
const mysql = require('mysql2/promise');
const dotenv = require('dotenv');

dotenv.config();

async function run() {
  try {
    const connection = await mysql.createConnection({
      host: process.env.DB_HOST,
      user: process.env.DB_USER,
      password: process.env.DB_PASS,
      multipleStatements: true
    });

    console.log("Connected to MySQL.");
    
    const sql = fs.readFileSync('database.sql', 'utf8');
    
    console.log("Executing SQL script...");
    await connection.query(sql);
    
    console.log("SQL script executed successfully!");
    
    await connection.end();
  } catch (err) {
    console.error("Error executing SQL:", err);
  }
}

run();
