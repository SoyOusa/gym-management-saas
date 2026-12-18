
const dotenv = require("dotenv");

dotenv.config();

const app = require("./app");
const connectDB = require("./config/db");
const { expireMemberships,
        notifyExpiringMemberships,
 } = require("./services/membershipExpirationService");

const PORT = process.env.PORT || 5000;

const initializeDatabase = async () => {
    try {
        await connectDB();

        // Run immediately after connecting
        await expireMemberships();
        await notifyExpiringMemberships();

        // Check every hour
        setInterval(async () => {
            try {
                await expireMemberships();
                await notifyExpiringMemberships();
            } catch (error) {
                console.error("Scheduled membership check failed:", error);
            }
        }, 60 * 60 * 1000);
        console.log("Membership expiration scheduler started");

    } catch (error) {
        console.error("Database initialization error:", error);
        process.exit(1);
    }
};


initializeDatabase();


app.listen(PORT, ()=>{
    console.log(`Server running on port ${PORT}`);
});

