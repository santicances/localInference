import onnxruntime_genai as og
from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
import uvicorn
import time
import uuid

app = FastAPI()
app.mount("/static", StaticFiles(directory="."), name="static")

# CONFIGURACIÓN DEL MODELO
MODEL_FOLDER = r"C:\Users\santi\source\repos\inferenciaLocal\Phi-3.5-NPU"
print("🚀 Cargando Motor NPU...")
try:
    model = og.Model(MODEL_FOLDER)
    tokenizer = og.Tokenizer(model)
    print("✅ NPU Lista.")
except Exception as e:
    print(f"❌ Error: {e}")

chat_sessions: Dict[str, Dict[str, Any]] = {}

class WebChatRequest(BaseModel):
    prompt: str
    chat_id: Optional[str] = None

class OpenAIRequest(BaseModel):
    messages: List[Dict[str, str]]
    model: str = "phi-3.5-mini"

@app.get("/")
async def get_index(): return FileResponse('index.html')

@app.get("/api/chats")
async def get_all_chats(): return chat_sessions

@app.post("/api/v1/chat")
async def web_chat(req: WebChatRequest):
    chat_id = req.chat_id or f"web-{uuid.uuid4().hex[:6]}"
    if chat_id not in chat_sessions:
        chat_sessions[chat_id] = {"title": req.prompt[:30]+"...", "messages": [], "source": "web"}
    
    # Inferencia
    tokens = tokenizer.encode(f"<|user|>\n{req.prompt}<|end|>\n<|assistant|>\n")
    params = og.GeneratorParams(model)
    params.set_search_options(max_length=1024)
    generator = og.Generator(model, params)
    generator.append_tokens(tokens)
    
    output = ""
    while not generator.is_done():
        generator.generate_next_token()
        output += tokenizer.decode(generator.get_next_tokens()[0])
    
    # LIMPIEZA DE FORMATO (Mejora 2)
    clean_text = output.replace("<|end|>", "").strip()
    clean_text = clean_text.encode('utf-8', 'ignore').decode('utf-8')
    
    chat_sessions[chat_id]["messages"].append({"role": "user", "content": req.prompt})
    chat_sessions[chat_id]["messages"].append({"role": "assistant", "content": clean_text})
    
    return {"response": clean_text, "chat_id": chat_id}

# Endpoint para OpenCode
@app.post("/v1/chat/completions")
async def opencode_endpoint(req: OpenAIRequest):
    user_msg = req.messages[-1]["content"]
    res = await web_chat(WebChatRequest(prompt=user_msg))
    return {
        "choices": [{"message": {"role": "assistant", "content": res["response"]}}],
        "model": req.model, "id": res["chat_id"]
    }

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)