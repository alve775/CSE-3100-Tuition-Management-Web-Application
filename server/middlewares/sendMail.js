import {createTransport} from 'nodemailer'

// People choose their own name, so it could contain HTML such as links or images.
// Escaping makes the email show those characters as normal text.
const escapeHtml = (text) => {
    return text
        .replaceAll("&", "&amp;") // must be first, or it would change the ones below
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
};

const sendMail = async(email, subject, data) => {
    const transport = createTransport({
        host: "smtp.gmail.com",
        port: 465,
        auth: {
            user: process.env.Gmail,
            pass: process.env.Password
        },
    });

    const html = 
`<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Confirm your email</title>
    <!-- The same colours as the website. Email apps cannot load its fonts. -->
    <style>
        body {
            margin: 0;
            padding: 40px 16px;
            background-color: #dfe4e2;
            font-family: Georgia, serif;
            color: #14211c;
        }
        .page {
            max-width: 440px;
            margin: 0 auto;
            padding: 40px 32px;
            background-color: #fbfbf9;
            border: 7px solid #0f3a2f;
        }
        h1 {
            margin: 0 0 20px;
            font-size: 30px;
            font-weight: normal;
        }
        p {
            margin: 0 0 20px;
            font-size: 17px;
            line-height: 1.6;
        }
        .otp {
            font-size: 38px;
            letter-spacing: 6px;
            color: #0f3a2f;
        }
    </style>
</head>
<body>
    <div class="page">
        <h1>Confirm your email</h1>
        <p>Hello ${escapeHtml(data.name)}, this is your code:</p>
        <p class="otp">${data.otp}</p>
        <p>It works for ${data.expiresInMinutes} minutes. If you did not create an account, you can ignore this email.</p>
    </div>
</body>
</html>
`;

    await transport.sendMail({
        from: process.env.Gmail,
        to: email,
        subject,
        html
    })
}

export default sendMail;