const requiredVariables = [
    'PORT',
    'DB',
    'JWT_SECRET',
    'Activation_secret',
    'Gmail',
    'Password',
];

// Stops the server at startup if a required variable is missing or empty.
// Only names are printed, never values, because most of these are secrets.
export const checkEnv = () => {
    const missing = requiredVariables.filter((name) => !process.env[name]?.trim());

    if (missing.length > 0) {
        console.error(`Missing environment variables: ${missing.join(', ')}`);
        console.error('Set them in server/.env (see server/.env.example). Names are case-sensitive on macOS and Linux.');
        process.exit(1);
    }
};
