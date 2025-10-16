# Collab Notes

This is a Next.js starter project for a real-time collaboration application called Collab Notes.

## Getting Started

To get the project running locally, follow these steps.

### 1. Prerequisites

- [Node.js](https://nodejs.org/) (version 20 or later recommended)
- [npm](https://www.npmjs.com/) (usually comes with Node.js)

### 2. Set Up Environment Variables

This project uses both client-side and server-side Firebase SDKs. You will need credentials for both.

1.  **Create a new file named `.env.local` in the root of the project folder.** You can copy the contents of `.env.local.example` to get started.

2.  **Add your Client-Side API Key**:
    *   You can get a Google AI API key from [Google AI Studio](https://aistudio.google.com/app/apikey). This key is used for Genkit features.
    *   Add it to your `.env.local` file:
        ```env
        GEMINI_API_KEY=your_google_ai_api_key_here
        ```

3.  **Add your Server-Side Service Account Credentials**:
    *   The Firebase Admin SDK requires a service account to authenticate on the server.
    *   Go to your Firebase Project Settings > Service accounts.
    *   Click "Generate new private key" and download the JSON file.
    *   Open the downloaded JSON file and copy the values for `project_id`, `private_key`, and `client_email`.
    *   Add them to your `.env.local` file. **Important**: When you copy the `private_key`, it will contain `\n` characters for newlines. You must preserve these literally.

    Your `.env.local` file should look like this:
    ```env
    GEMINI_API_KEY=your_google_ai_api_key_here
    FIREBASE_PROJECT_ID="your-project-id"
    FIREBASE_CLIENT_EMAIL="firebase-adminsdk-..."
    FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n ... \n-----END PRIVATE KEY-----\n"
    ```

### 3. Install Dependencies

Open your terminal, navigate to the project's root directory, and run the following command to install all the required packages:

```bash
npm install
```

### 4. Run the Development Server

After the dependencies are installed, you can start the local development server:

```bash
npm run dev
```

This will start the application on your local machine. You can view it by opening your web browser and navigating to:

[http://localhost:3000](http://localhost:3000)

The application will automatically reload if you make any changes to the code.
