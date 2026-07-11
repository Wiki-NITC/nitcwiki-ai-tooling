function renderChat() {
  return `
    <div class="chat-page">
      <div class="chat-header">
        <h2>Ask the Wiki</h2>
        <button id="chat-clear" class="btn-icon" title="Clear chat">🗑️</button>
      </div>
      <div id="chat-messages" class="chat-messages">
        <div class="msg msg-welcome">
          <div class="msg-content">
            <p>Ask me anything about the NITC Wiki!</p>
            <p class="examples">
              Try: <button class="example-q">When is FOSSMeet 2026?</button><br>
              <button class="example-q">Tell me about Tathva</button><br>
              <button class="example-q">What clubs are at NITC?</button>
            </p>
          </div>
        </div>
      </div>
      <div class="chat-input-bar">
        <textarea id="chat-input" rows="1" placeholder="Ask a question..."></textarea>
        <button id="chat-send" class="btn-send" disabled>Send</button>
      </div>
    </div>
  `;
}

const chatState = {
  messages: [],
  processing: false,
};

function addMessage(role, content, toolInfo) {
  const container = document.getElementById('chat-messages');
  const div = document.createElement('div');
  div.className = 'msg msg-' + role;

  let inner = '<div class="msg-content">';
  if (role === 'user') {
    inner += '<p>' + escHtml(content) + '</p>';
  } else if (role === 'assistant') {
    inner += '<div class="markdown">' + marked.parse(content) + '</div>';
  } else if (role === 'tool-result') {
    inner += '<details><summary>' + escHtml(toolInfo || 'Tool result') + '</summary><pre>' + escHtml(content) + '</pre></details>';
  }
  inner += '</div>';
  div.innerHTML = inner;
  container.appendChild(div);
  container.scrollTop = container.scrollHeight;
}

function addAssistantMessage() {
  const container = document.getElementById('chat-messages');
  const div = document.createElement('div');
  div.className = 'msg msg-assistant';
  div.innerHTML = '<div class="msg-content"><div class="markdown"></div></div>';
  container.appendChild(div);
  container.scrollTop = container.scrollHeight;
  return div.querySelector('.markdown');
}

function addTypingIndicator() {
  const container = document.getElementById('chat-messages');
  const div = document.createElement('div');
  div.className = 'msg msg-assistant typing';
  div.id = 'typing-indicator';
  div.innerHTML = '<div class="msg-content"><span class="dots"><span>.</span><span>.</span><span>.</span></span></div>';
  container.appendChild(div);
  container.scrollTop = container.scrollHeight;
}

function removeTypingIndicator() {
  const el = document.getElementById('typing-indicator');
  if (el) el.remove();
}

function setupChat() {
  const input = document.getElementById('chat-input');
  const sendBtn = document.getElementById('chat-send');
  const clearBtn = document.getElementById('chat-clear');

  function adjustInput() {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 150) + 'px';
    sendBtn.disabled = !input.value.trim() || chatState.processing;
  }

  input.oninput = adjustInput;

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!sendBtn.disabled) sendMessage();
    }
  });

  sendBtn.onclick = sendMessage;

  clearBtn.onclick = () => {
    chatState.messages = [];
    const container = document.getElementById('chat-messages');
    container.querySelectorAll('.msg:not(.msg-welcome)').forEach(el => el.remove());
  };

  document.querySelectorAll('.example-q').forEach(btn => {
    btn.onclick = () => {
      input.value = btn.textContent;
      adjustInput();
      sendMessage();
    };
  });
}

async function sendMessage() {
  const input = document.getElementById('chat-input');
  const text = input.value.trim();
  if (!text || chatState.processing) return;

  if (!Settings.hasApiKey() && !Settings.get('apiBaseUrl').includes('localhost') && !Settings.get('apiBaseUrl').includes('127.0.0.1') && !Settings.get('apiBaseUrl').includes('192.168.')) {
    showToast('Set your API key in Settings first');
    return;
  }

  chatState.processing = true;
  document.getElementById('chat-send').disabled = true;

  addMessage('user', text);
  chatState.messages.push({ role: 'user', content: text });

  addTypingIndicator();
  input.value = '';
  input.style.height = 'auto';

  const settings = Settings.getAll();

  try {
    const events = [];
    const currentTextChunks = [];

    // Phase 1: initial ask
    const gen = AIOrchestrator.ask(chatState.messages, settings);

    for await (const event of gen) {
      events.push(event);
      if (event.type === 'text') {
        currentTextChunks.push(event.content);
      }
    }

    removeTypingIndicator();

    // display initial text
    let mdEl = null;
    if (currentTextChunks.length > 0) {
      const text = currentTextChunks.join('');
      mdEl = addAssistantMessage();
      mdEl.innerHTML = marked.parse(text);
      chatState.messages.push({ role: 'assistant', content: text });
    }

    // Phase 2: execute tool calls
    if (events.some(e => e.type === 'tool_calls_complete')) {
      const results = await AIOrchestrator.executeToolCalls(events, chatState.messages);

      for (const r of results) {
        const content = typeof r.result === 'object' ? JSON.stringify(r.result, null, 2) : String(r.result);
        addMessage('tool-result', content, r.name + ' → ' + (r.error ? 'Error: ' + r.error : 'Done'));
      }

      // Phase 3: follow-up AI response with tool results
      addTypingIndicator();
      const followUpMsgs = chatState.messages.concat([{
        role: 'user',
        content: 'Now give a concise answer based on the tool results above. If you have the information, answer directly. If not, say so.',
      }]);
      const gen2 = AIOrchestrator.ask(followUpMsgs, settings);
      let finalText = '';

      for await (const event of gen2) {
        if (event.type === 'text') {
          finalText += event.content;
        }
      }

      removeTypingIndicator();
      if (finalText) {
        mdEl = addAssistantMessage();
        mdEl.innerHTML = marked.parse(finalText);
        chatState.messages.push({ role: 'assistant', content: finalText });
      }
    }
  } catch (err) {
    removeTypingIndicator();
    const mdEl = addAssistantMessage();
    mdEl.innerHTML = '<p class="error">Error: ' + escHtml(err.message) + '</p>';
  }

  chatState.processing = false;
  const sendBtn = document.getElementById('chat-send');
  sendBtn.disabled = !document.getElementById('chat-input').value.trim();
}
