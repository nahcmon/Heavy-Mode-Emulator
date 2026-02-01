# Heavy Mode Emulator 🧠

A powerful, client-side parallel inference engine designed to emulate "reasoning" capabilities using local LLMs. 

Inspired by concepts like "Make It Heavy" and multi-agent orchestration, this web application connects to any OpenAI-compatible local server (LM Studio, Ollama, vLLM) to perform complex tasks using parallel agents.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![React](https://img.shields.io/badge/react-%2320232a.svg?style=flat&logo=react&logoColor=%2361DAFB)
![TypeScript](https://img.shields.io/badge/typescript-%23007ACC.svg?style=flat&logo=typescript&logoColor=white)

## ✨ Key Features

- **🚀 Universal Compatibility**: Works with any OpenAI-compatible API (LM Studio, Ollama, LocalAI, vLLM).
- **🤖 Multi-Strategy Inference**:
  - **Divide & Conquer**: An Orchestrator breaks complex queries into N sub-tasks, solved in parallel.
  - **Ensemble Mode**: Runs the same query across multiple agents to reduce hallucination via consensus.
- **⚡ Live Parallel Streaming**: Watch multiple agents "think" simultaneously with interleaved token streaming.
- **📊 Real-time Metrics**: Track instantaneous tokens/sec, total context size, and generation time.
- **🧠 Auto-Scaling**: "Auto" mode lets the Orchestrator decide the optimal number of parallel agents for a specific task.
- **🎨 Modern UI**: Built with React, Tailwind CSS, and Lucide icons for a clean, "cyberpunk" aesthetic.

## 🛠️ Prerequisites

1. **Local LLM Server**: You need a local LLM runner exposing an OpenAI-compatible server.
   - **LM Studio**: Start the server (default port `1234`).
   - **Ollama**: `ollama serve` (default port `11434`).
   - **vLLM**: Standard OpenAI entry point.

2. **CORS Configuration**: Since this is a browser-based app, your local server **must** allow Cross-Origin Resource Sharing (CORS).
   - *LM Studio*: Enable "Cross-Origin-Resource-Sharing (CORS)" in the Server tab settings.
   - *Ollama*: Set environment variable `OLLAMA_ORIGINS="*"` before starting.

## 🚀 Getting Started

### Development
1. Clone the repository.
2. Install dependencies (standard React/Vite setup).
   ```bash
   npm install
   ```
3. Run the development server.
   ```bash
   npm run dev
   ```

## 📖 Usage Guide

1. **Connect**: Enter your Local LLM Base URL (e.g., `http://localhost:1234/v1`) in the config bar.
2. **Select Model**: Click the refresh icon and select your loaded model.
3. **Choose Strategy**:
   - Select **Divide & Conquer** for complex, multi-faceted questions.
   - Select **Ensemble** for verification or creative variety.
4. **Configure Agents**: Set a specific number or toggle **AUTO** to let the model decide (Divide & Conquer only).
5. **Run**: Click RUN and watch the agents swarm the problem.

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📄 License

This project is licensed under the MIT License.