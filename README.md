# Phantom-Cafe

---

☕ Phantom Cafe Application 

Your mood. Your coffee. Powered by Generative AI.

🎯 SPRING AI

This hands-on project focuses on understanding Spring AI and how Java applications interact with Large Language Models (LLMs).

Coffee Barista is the practical application we build to explore Spring AI, integrate Google Gemini, experiment with prompts, and develop an AI-powered application using Java.

 Application Architecture

       USER INPUT
     Mood + Temperature
             |
             v
          FRONTEND
       HTML + JavaScript
             |
             v
         SPRING BOOT
       REST CONTROLLER
             |
             v
          SPRING AI
          ChatClient
             |
             v
        GOOGLE GEMINI
             LLM
             |
             v
      AI-GENERATED RECIPE
             |
             v
       FRONTEND DISPLAY

🛠️ Technology Stack

Technology	Purpose
Java 24	Backend programming
Spring Boot 4.2.0	Application framework
Spring AI 2.0.0	Main learning focus: AI integration
Google Gemini	Large Language Model
Maven	Dependency management
HTML, CSS, JavaScript	Frontend
REST API	Frontend-backend communication

💻  Prerequisites

You need:

* macOS or Windows laptop
* Java JDK 24
* Git
* VS Code or IntelliJ IDEA
* Internet connection
* Google Gemini API key
* A MySQL database

No Node.js, Python or Docker is required. The application needs a MySQL database.

🚀  Getting Started

Step 1 — Clone the Repository

git clone https://github.com/Priyadarshini-A-S/Phantom-Cafe.git
cd Phantom-Cafe

Step 2 — Get Your Gemini API Key

1. Visit Google AI Studio.
2. Sign in with your Google account.
3. Create an API key.
4. Copy and keep it private.

⚠️ Security: Every student must use their own API key. Never upload API keys to GitHub or share them publicly.

Step 3 — Configure Gemini and MySQL

macOS — Terminal

export GEMINI_API_KEY="your-gemini-api-key"
export MYSQL_URL="your-mysql-jdbc-url"
export MYSQL_USERNAME="your-mysql-username"
export MYSQL_PASSWORD="your-mysql-password"

Windows — PowerShell

$env:GEMINI_API_KEY="your-gemini-api-key"
$env:MYSQL_URL="your-mysql-jdbc-url"
$env:MYSQL_USERNAME="your-mysql-username"
$env:MYSQL_PASSWORD="your-mysql-password"

Replace each placeholder with values from your own Gemini and MySQL accounts. Set them in the same terminal session used to launch the application. Do not commit credentials.

Step 4 — Verify Application Configuration

Open:

src/main/resources/application.properties

It should contain:

spring.ai.google.genai.api-key=${GEMINI_API_KEY}
spring.ai.google.genai.chat.model=gemini-3.5-flash-lite
spring.datasource.url=${MYSQL_URL}
spring.datasource.username=${MYSQL_USERNAME}
spring.datasource.password=${MYSQL_PASSWORD}

Never hardcode your API key in this file.

Step 5 — Run the Application

macOS

chmod +x mvnw
./mvnw spring-boot:run

Windows — PowerShell

.\mvnw.cmd spring-boot:run

Wait until Spring Boot starts successfully. Keep the terminal running.

Step 6 — Open the Application

Visit:

http://localhost:8080/

Select your mood, choose a temperature preference and click Brew My Coffee.

Your AI Barista is ready! ☕

🔍  Explore Spring AI — The Heart of This Project

Open:

src/main/java/com/demo/coffee/CoffeeController.java

Find the following implementation:

private final ChatClient chatClient;
public CoffeeController(ChatClient.Builder builder) {
    this.chatClient = builder.build();
}

This is where Spring AI’s ChatClient is created.

Explore the AI interaction:

return chatClient.prompt()
        .system("""
            You are Coffee Barista, a funny and creative
            Bengaluru coffee expert.
            Recommend one unique coffee based on the
            customer's mood and temperature preference.
            """)
        .user("""
            Customer mood: %s
            Coffee preference: %s
            """.formatted(mood, temperature))
        .call()
        .content();

Understand the Spring AI Components

Component	Purpose
ChatClient	Interface for interacting with the AI model
prompt()	Starts building an AI request
system()	Defines the AI assistant’s behaviour
user()	Sends the user’s input
call()	Executes the model interaction
content()	Retrieves the generated response

This is the most important part of the project. Understand how Spring AI connects your Java application to Gemini.

📁  Project Structure

coffee-barista/
│
├── src/
│   └── main/
│       ├── java/
│       │   └── com/demo/coffee/
│       │       ├── CoffeeApplication.java
│       │       └── CoffeeController.java
│       │
│       └── resources/
│           ├── application.properties
│           └── static/
│               └── index.html
│
├── pom.xml
├── mvnw
├── mvnw.cmd
└── README.md

Backend: Java + Spring Boot
Repository: https://github.com/BytesofSurajm/coffee-barista
