let currentChatId = null;

// Configuración de Marked (Mejora 1)
marked.setOptions({
    highlight: function(code, lang) {
        return hljs.highlightAuto(code).value;
    },
    breaks: true
});

// Función de Copiado (Mejora 3 y 4)
async function copyToClipboard(text, btn) {
    await navigator.clipboard.writeText(text);
    const original = btn.innerHTML;
    btn.innerHTML = '<i class="fa-solid fa-check text-green-500"></i>';
    setTimeout(() => btn.innerHTML = original, 2000);
}

async function send() {
    const input = document.getElementById('in');
    const win = document.getElementById('chat-win');
    const text = input.value.trim();
    if (!text) return;

    input.value = '';
    input.style.height = 'auto';

    // UI: Mensaje Usuario
    win.innerHTML += `<div class="flex justify-end mb-6 animate-fade-in"><div class="bg-blue-700 px-5 py-3 rounded-2xl rounded-tr-none text-sm max-w-[80%] shadow-lg">${text}</div></div>`;
    
    // UI: Mensaje AI (Carga)
    const aiId = 'ai-' + Date.now();
    win.innerHTML += `
        <div class="flex flex-col mb-8 animate-fade-in group">
            <div class="flex justify-between items-center mb-2 px-1">
                <span class="text-[10px] font-bold text-gray-500 uppercase tracking-widest">NPU Assistant</span>
                <button onclick="copyToClipboard(document.getElementById('${aiId}').innerText, this)" class="opacity-0 group-hover:opacity-100 transition text-gray-500 hover:text-white"><i class="fa-solid fa-copy"></i></button>
            </div>
            <div id="${aiId}" class="bg-white/5 border border-white/5 px-6 py-5 rounded-2xl text-sm leading-relaxed markdown-body">
                <div class="flex gap-1"><div class="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce"></div><div class="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" style="animation-delay:0.2s"></div><div class="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" style="animation-delay:0.4s"></div></div>
            </div>
        </div>`;
    
    win.scrollTop = win.scrollHeight;

    try {
        const res = await fetch('/api/v1/chat', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({prompt: text, chat_id: currentChatId})
        });
        const data = await res.json();
        currentChatId = data.chat_id;

        // Mejora 2 y 10: Limpieza y Escritura Progresiva
        const cleanMsg = data.response.replace(/\ufffd/g, ''); 
        const aiDiv = document.getElementById(aiId);
        aiDiv.innerHTML = marked.parse(cleanMsg); // Renderizado Markdown Pro
        
        // Mejora 5: Botones de copia en bloques de código
        aiDiv.querySelectorAll('pre').forEach(pre => {
            const copyBtn = document.createElement('button');
            copyBtn.className = 'code-copy-btn';
            copyBtn.innerHTML = '<i class="fa-solid fa-copy"></i>';
            copyBtn.onclick = () => copyToClipboard(pre.innerText, copyBtn);
            pre.appendChild(copyBtn);
        });

        hljs.highlightAll();
        loadChatList();
    } catch (e) {
        document.getElementById(aiId).innerText = "Error de hardware local.";
    }
    win.scrollTop = win.scrollHeight;
}

async function loadChatList() {
    const res = await fetch('/api/chats');
    const chats = await res.json();
    const list = document.getElementById('chat-list');
    list.innerHTML = '';
    Object.entries(chats).reverse().forEach(([id, data]) => {
        const active = id === currentChatId;
        list.innerHTML += `<div onclick="loadChat('${id}')" class="p-3 rounded-xl cursor-pointer truncate text-xs transition ${active ? 'bg-blue-600/20 border border-blue-500/50' : 'hover:bg-white/5'}">
            ${data.source === 'opencode' ? '💻' : '💬'} ${data.title}
        </div>`;
    });
}

function newChat() {
    currentChatId = null;
    document.getElementById('chat-win').innerHTML = '';
    document.getElementById('chat-title').innerText = "Nuevo Chat";
}

async function loadChat(id) {
    currentChatId = id;
    const res = await fetch('/api/chats');
    const chats = await res.json();
    const chat = chats[id];
    const win = document.getElementById('chat-win');
    win.innerHTML = '';
    chat.messages.forEach(m => {
        const isAI = m.role === 'assistant';
        win.innerHTML += isAI ? 
            `<div class="flex flex-col mb-8"><div class="text-[10px] font-bold text-gray-500 mb-2 uppercase px-1">NPU Assistant</div><div class="bg-white/5 p-6 rounded-2xl text-sm markdown-body">${marked.parse(m.content)}</div></div>` :
            `<div class="flex justify-end mb-6"><div class="bg-blue-700 px-5 py-3 rounded-2xl text-sm">${m.content}</div></div>`;
    });
    hljs.highlightAll();
    win.scrollTop = win.scrollHeight;
    loadChatList();
}

loadChatList();
setInterval(loadChatList, 5000);