// Mika AI Chat Frontend Application

// State
let currentUser = null;
let currentConversation = null;
let conversations = [];
let selectedImages = [];
let selectedFile = null;  // Store uploaded file data
let isStreaming = false;
let availableModels = [];
let selectedModel = 'gpt-4o-mini';

// Initialize app
document.addEventListener('DOMContentLoaded', async () => {
    await loadUserInfo();
    await loadModels();
    await loadConversations();
    setupResponsive();
});

// Load user info
async function loadUserInfo() {
    try {
        const response = await fetch('/auth/me');
        if (response.ok) {
            currentUser = await response.json();
            document.getElementById('userInfo').textContent = currentUser.email;

            if (currentUser.is_blocked) {
                showError('Your account has insufficient points. Please top up in Aurora platform.');
            }
        } else {
            // Not logged in, redirect to login
            window.location.href = '/auth/login';
        }
    } catch (error) {
        console.error('Failed to load user info:', error);
        window.location.href = '/auth/login';
    }
}

// Load models
async function loadModels() {
    try {
        const response = await fetch('/api/models');
        if (!response.ok) throw new Error('Failed to load models');

        const data = await response.json();
        availableModels = data.models || [];
        selectedModel = data.default_model || 'gpt-4o-mini';

        const modelSelect = document.getElementById('modelSelect');
        modelSelect.innerHTML = '';

        if (availableModels.length === 0) {
            modelSelect.innerHTML = '<option value="gpt-4o-mini">gpt-4o-mini (default)</option>';
        } else {
            availableModels.forEach(model => {
                const option = document.createElement('option');
                option.value = model.id;
                option.textContent = model.display_name || model.id;
                if (model.id === selectedModel) {
                    option.selected = true;
                }
                modelSelect.appendChild(option);
            });
        }

        // Update selected model on change
        modelSelect.addEventListener('change', (e) => {
            selectedModel = e.target.value;
            // Show/hide search toggle based on model
            updateSearchToggleVisibility();
        });

        // Initialize search toggle visibility
        updateSearchToggleVisibility();

    } catch (error) {
        console.error('Failed to load models:', error);
        document.getElementById('modelSelect').innerHTML = '<option value="gpt-4o-mini">gpt-4o-mini (default)</option>';
    }
}

// Update search toggle visibility based on selected model
function updateSearchToggleVisibility() {
    const searchContainer = document.getElementById('searchToggleContainer');
    if (selectedModel === 'agent') {
        searchContainer.style.display = 'block';
    } else {
        searchContainer.style.display = 'none';
    }
}

// Load conversations
async function loadConversations() {
    try {
        const response = await fetch('/api/conversations');
        if (!response.ok) throw new Error('Failed to load conversations');

        const data = await response.json();
        conversations = data.conversations;
        renderConversations();
    } catch (error) {
        console.error('Failed to load conversations:', error);
    }
}

// Render conversations list
function renderConversations() {
    const container = document.getElementById('conversationsList');
    container.innerHTML = '';

    if (conversations.length === 0) {
        container.innerHTML = '<div style="padding: 20px; text-align: center; color: var(--text-secondary); font-size: 13px;">No conversations yet</div>';
        return;
    }

    conversations.forEach(conv => {
        const item = document.createElement('div');
        item.className = 'conversation-item' + (currentConversation?.id === conv.id ? ' active' : '');
        item.innerHTML = `
            <span class="conversation-title" title="${conv.title}">${conv.title}</span>
            <button class="delete-conversation" onclick="deleteConversation('${conv.id}', event)">×</button>
        `;
        item.onclick = (e) => {
            if (!e.target.classList.contains('delete-conversation')) {
                loadConversation(conv.id);
            }
        };
        container.appendChild(item);
    });
}

// Create new conversation
async function createNewConversation() {
    try {
        const response = await fetch('/api/conversations', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: 'New Conversation' })
        });

        if (!response.ok) throw new Error('Failed to create conversation');

        const conversation = await response.json();
        conversations.unshift(conversation);
        currentConversation = conversation;

        renderConversations();
        clearMessages();
        document.getElementById('emptyState').classList.remove('hidden');
    } catch (error) {
        console.error('Failed to create conversation:', error);
        alert('Failed to create new conversation');
    }
}

// Load conversation
async function loadConversation(id) {
    try {
        const response = await fetch(`/api/conversations/${id}`);
        if (!response.ok) throw new Error('Failed to load conversation');

        currentConversation = await response.json();
        renderConversations();
        renderMessages(currentConversation.messages);
    } catch (error) {
        console.error('Failed to load conversation:', error);
        alert('Failed to load conversation');
    }
}

// Delete conversation
async function deleteConversation(id, event) {
    event.stopPropagation();

    if (!confirm('Delete this conversation?')) return;

    try {
        const response = await fetch(`/api/conversations/${id}`, {
            method: 'DELETE'
        });

        if (!response.ok) throw new Error('Failed to delete conversation');

        conversations = conversations.filter(c => c.id !== id);

        if (currentConversation?.id === id) {
            currentConversation = null;
            clearMessages();
            document.getElementById('emptyState').classList.remove('hidden');
        }

        renderConversations();
    } catch (error) {
        console.error('Failed to delete conversation:', error);
        alert('Failed to delete conversation');
    }
}

// Render messages
function renderMessages(messages) {
    const container = document.getElementById('messagesContainer');
    container.innerHTML = '';

    const emptyState = document.getElementById('emptyState');
    if (emptyState) {
        emptyState.classList.add('hidden');
    }

    messages.forEach(msg => {
        appendMessage(msg.role, msg.content);
    });

    scrollToBottom();
}

// Clear messages
function clearMessages() {
    const container = document.getElementById('messagesContainer');
    container.innerHTML = '<div class="empty-state" id="emptyState"><h1>Mika AI</h1><p>Start a conversation</p></div>';
}

// Append message
function appendMessage(role, content, streaming = false) {
    document.getElementById('emptyState')?.classList.add('hidden');

    const container = document.getElementById('messagesContainer');
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${role}`;
    messageDiv.id = streaming ? 'streaming-message' : '';

    const avatar = document.createElement('div');
    avatar.className = 'message-avatar';
    avatar.textContent = role === 'user' ? 'U' : 'AI';

    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';

    const textDiv = document.createElement('div');
    textDiv.className = 'message-text';

    if (role === 'user') {
        // User message
        if (typeof content === 'string') {
            textDiv.textContent = content;
        } else {
            textDiv.textContent = content.text || '';

            // Show file attachment badge
            if (content.file) {
                const fileBadge = document.createElement('div');
                fileBadge.className = 'message-file';
                const fileIcon = content.file.type === '.txt' ? '📝' : '📄';
                fileBadge.innerHTML = `
                    <span class="file-icon">${fileIcon}</span>
                    <span>${content.file.name}</span>
                `;
                textDiv.appendChild(fileBadge);
            }

            if (content.images && content.images.length > 0) {
                content.images.forEach(imgData => {
                    const img = document.createElement('img');
                    img.src = imgData;
                    img.className = 'message-image';
                    textDiv.appendChild(img);
                });
            }
        }
    } else {
        // Assistant message - render markdown
        const text = typeof content === 'string' ? content : content.text || '';
        textDiv.innerHTML = renderMarkdown(text);
    }

    // Add text div first
    contentDiv.appendChild(textDiv);

    // Then add preview button for assistant messages with HTML (must be after textDiv)
    if (role === 'assistant') {
        const text = typeof content === 'string' ? content : content.text || '';
        const hasHTML = containsHTMLCode(text);
        if (hasHTML) {
            const previewBtn = document.createElement('button');
            previewBtn.className = 'preview-html-btn';
            previewBtn.textContent = '🔍 预览 HTML';
            previewBtn.onclick = () => generateHTMLPreview(text);
            contentDiv.appendChild(previewBtn);
        }
    }
    messageDiv.appendChild(avatar);
    messageDiv.appendChild(contentDiv);
    container.appendChild(messageDiv);

    if (!streaming) {
        scrollToBottom();
    }

    return textDiv;
}

// Render markdown with syntax highlighting
function renderMarkdown(text) {
    if (!text) return '';

    // Use marked.js to parse markdown
    const html = marked.parse(text);

    // Create a temporary div to process the HTML
    const temp = document.createElement('div');
    temp.innerHTML = html;

    // Highlight code blocks
    temp.querySelectorAll('pre code').forEach((block) => {
        hljs.highlightElement(block);
    });

    return temp.innerHTML;
}

// Send message
async function sendMessage() {
    if (isStreaming) return;

    const input = document.getElementById('messageInput');
    const text = input.value.trim();

    if (!text && selectedImages.length === 0 && !selectedFile) return;

    // Create conversation if needed
    if (!currentConversation) {
        await createNewConversation();
    }

    // Build API message with file content (for AI processing)
    let apiMessageText = text;
    if (selectedFile) {
        apiMessageText = `[文件: ${selectedFile.name}]\n\n${selectedFile.text}\n\n---\n${text}`;
    }

    // Build display message (without file text content - only show badge)
    const displayMessage = {
        text: text,
        images: selectedImages,
        file: selectedFile ? {
            name: selectedFile.name,
            type: selectedFile.type
        } : null
    };

    // Build API message
    const apiMessage = {
        text: apiMessageText,
        images: selectedImages
    };

    // Clear input
    input.value = '';
    selectedImages = [];
    selectedFile = null;
    document.getElementById('imagePreviewContainer').innerHTML = '';
    document.getElementById('filePreviewContainer').innerHTML = '';
    autoResize(input);

    // Show user message (display version without file text)
    appendMessage('user', displayMessage);

    // Disable send button
    isStreaming = true;
    document.getElementById('sendBtn').disabled = true;

    // Create assistant message placeholder
    const assistantTextDiv = appendMessage('assistant', '', true);
    let fullText = '';

    try {
        const response = await fetch('/api/chat/stream', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                conversation_id: currentConversation.id,
                model: selectedModel,
                message: apiMessage,  // Send API message with file content
                enable_search: selectedModel === 'agent' ? document.getElementById('searchToggle').checked : false
            })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.message || 'Chat request failed');
        }

        // Read SSE stream
        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value);
            const lines = chunk.split('\n');

            for (const line of lines) {
                if (line.startsWith('data: ')) {
                    const data = line.substring(6);
                    if (data === '[DONE]') continue;

                    try {
                        const parsed = JSON.parse(data);
                        const delta = parsed.choices?.[0]?.delta?.content;

                        if (delta) {
                            fullText += delta;
                            assistantTextDiv.innerHTML = renderMarkdown(fullText);
                            scrollToBottom(true);
                        }
                    } catch (e) {
                        // Ignore parse errors
                    }
                }
            }
        }

        // Remove streaming ID
        document.getElementById('streaming-message')?.removeAttribute('id');

        // Reload conversation to get updated messages
        await loadConversation(currentConversation.id);

    } catch (error) {
        console.error('Chat error:', error);
        document.getElementById('streaming-message')?.remove();
        showError(error.message);
    } finally {
        isStreaming = false;
        document.getElementById('sendBtn').disabled = false;
        input.focus();
    }
}

// Handle unified file upload (images + documents)
async function handleFileUpload(event) {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    for (const file of files) {
        const fileType = file.type;
        const fileName = file.name;
        const ext = fileName.substring(fileName.lastIndexOf('.')).toLowerCase();

        // Check if it's an image
        if (fileType.startsWith('image/')) {
            // Process as image
            if (selectedImages.length >= 5) {
                alert('Maximum 5 images allowed');
                break;
            }

            const reader = new FileReader();
            reader.onload = (e) => {
                selectedImages.push(e.target.result);
                renderImagePreviews();
            };
            reader.readAsDataURL(file);
        }
        // Check if it's a document (.txt or .docx)
        else if (ext === '.txt' || ext === '.docx') {
            // Only allow one document at a time
            if (selectedFile) {
                alert('只能上传一个文档文件');
                continue;
            }

            if (file.size > 10 * 1024 * 1024) {
                alert('文件大小不能超过 10MB');
                continue;
            }

            try {
                // Upload file to server for parsing
                const formData = new FormData();
                formData.append('file', file);

                const response = await fetch('/api/upload/file', {
                    method: 'POST',
                    body: formData
                });

                if (!response.ok) {
                    const error = await response.json();
                    throw new Error(error.message || 'Upload failed');
                }

                const data = await response.json();

                // Store file data
                selectedFile = {
                    name: data.file.name,
                    type: data.file.type,
                    size: data.file.size,
                    text: data.file.text,
                    charCount: data.file.charCount
                };

                // Render file preview
                renderFilePreview();

            } catch (error) {
                console.error('File upload error:', error);
                alert('文件上传失败: ' + error.message);
            }
        } else {
            alert('不支持的文件类型。请上传图片或 .txt/.docx 文件');
        }
    }

    event.target.value = '';
}

// Handle image selection
function handleImageSelect(event) {
    const files = event.target.files;

    for (const file of files) {
        if (selectedImages.length >= 5) {
            alert('Maximum 5 images allowed');
            break;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            selectedImages.push(e.target.result);
            renderImagePreviews();
        };
        reader.readAsDataURL(file);
    }

    event.target.value = '';
}

// Render image previews
function renderImagePreviews() {
    const container = document.getElementById('imagePreviewContainer');
    container.innerHTML = '';

    selectedImages.forEach((imgData, index) => {
        const preview = document.createElement('div');
        preview.className = 'image-preview';
        preview.innerHTML = `
            <img src="${imgData}" alt="Preview">
            <button class="remove-image" onclick="removeImage(${index})">×</button>
        `;
        container.appendChild(preview);
    });
}

// Remove image
function removeImage(index) {
    selectedImages.splice(index, 1);
    renderImagePreviews();
}

// Handle file selection (TXT/DOCX)
async function handleFileSelect(event) {
    const file = event.target.files[0];
    if (!file) return;

    const allowedTypes = ['.txt', '.docx'];
    const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();

    if (!allowedTypes.includes(ext)) {
        alert('只支持 .txt 和 .docx 文件');
        event.target.value = '';
        return;
    }

    if (file.size > 10 * 1024 * 1024) {
        alert('文件大小不能超过 10MB');
        event.target.value = '';
        return;
    }

    try {
        // Upload file to server for parsing
        const formData = new FormData();
        formData.append('file', file);

        const response = await fetch('/api/upload/file', {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.message || 'Upload failed');
        }

        const data = await response.json();

        // Store file data
        selectedFile = {
            name: data.file.name,
            type: data.file.type,
            size: data.file.size,
            text: data.file.text,
            charCount: data.file.charCount
        };

        // Render file preview
        renderFilePreview();

    } catch (error) {
        console.error('File upload error:', error);
        alert('文件上传失败: ' + error.message);
    }

    event.target.value = '';
}

// Render file preview
function renderFilePreview() {
    const container = document.getElementById('filePreviewContainer');

    if (!selectedFile) {
        container.innerHTML = '';
        return;
    }

    const fileIcon = selectedFile.type === '.txt' ? '📝' : '📄';
    const sizeKB = (selectedFile.size / 1024).toFixed(1);

    container.innerHTML = `
        <div class="file-preview">
            <span class="file-icon">${fileIcon}</span>
            <div class="file-info">
                <div class="file-name">${selectedFile.name}</div>
                <div class="file-size">${sizeKB} KB · ${selectedFile.charCount} 字符</div>
            </div>
            <button class="remove-file" onclick="removeFile()">×</button>
        </div>
    `;
}

// Remove file
function removeFile() {
    selectedFile = null;
    renderFilePreview();
}

// Voice input
function startVoiceInput() {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
        alert('Voice input is not supported in your browser');
        return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();

    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    const voiceBtn = document.getElementById('voiceBtn');
    voiceBtn.style.color = 'red';

    recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        document.getElementById('messageInput').value += transcript;
        autoResize(document.getElementById('messageInput'));
    };

    recognition.onend = () => {
        voiceBtn.style.color = '';
    };

    recognition.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        voiceBtn.style.color = '';
    };

    recognition.start();
}

// Handle input keydown
function handleInputKeydown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        sendMessage();
    }
}

// Auto-resize textarea
function autoResize(textarea) {
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 200) + 'px';
}

// Scroll to bottom
function scrollToBottom(smooth = false) {
    const container = document.getElementById('messagesContainer');
    const shouldScroll = container.scrollHeight - container.scrollTop - container.clientHeight < 100;

    if (shouldScroll || !smooth) {
        container.scrollTop = container.scrollHeight;
    }
}

// Logout
async function logout() {
    try {
        await fetch('/auth/logout', { method: 'POST' });
        window.location.href = '/';
    } catch (error) {
        console.error('Logout error:', error);
        window.location.href = '/';
    }
}

// Show error
function showError(message) {
    const container = document.getElementById('messagesContainer');
    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-message';
    errorDiv.textContent = message;
    container.appendChild(errorDiv);
    scrollToBottom();
}

// Toggle sidebar (mobile)
function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('mobileOverlay');
    sidebar.classList.toggle('open');
    overlay.classList.toggle('show');
}

// Setup responsive
function setupResponsive() {
    if (window.innerWidth <= 768) {
        document.querySelector('.toggle-sidebar').classList.remove('hidden');
    }

    window.addEventListener('resize', () => {
        if (window.innerWidth <= 768) {
            document.querySelector('.toggle-sidebar').classList.remove('hidden');
        } else {
            document.querySelector('.toggle-sidebar').classList.add('hidden');
            document.getElementById('sidebar').classList.remove('open');
            document.getElementById('mobileOverlay').classList.remove('show');
        }
    });
}

// Check if text contains HTML code (in code blocks)
function containsHTMLCode(text) {
    // Check for HTML code blocks in markdown (with or without space after ```html)
    const htmlCodeBlockRegex = /```html[\s\S]*?```/gi;
    const htmlMatch = text.match(htmlCodeBlockRegex);
    if (htmlMatch) return true;

    // Check for incomplete HTML code blocks (missing closing ```)
    if (text.includes('```html') && text.includes('<!DOCTYPE html>')) {
        return true;
    }

    // Check for HTML tags in any code blocks
    const codeBlockRegex = /```[\s\S]*?```/gi;
    const codeMatches = text.match(codeBlockRegex);
    if (codeMatches) {
        return codeMatches.some(block =>
            block.includes('<!DOCTYPE html>') ||
            block.includes('<html') ||
            (block.includes('<body') && block.includes('</body>'))
        );
    }

    return false;
}

// Extract HTML code from message
function extractHTMLCode(text) {
    // Try to extract from ```html blocks (with or without space)
    const htmlCodeBlockRegex = /```html\s*\n?([\s\S]*?)```/gi;
    let match = htmlCodeBlockRegex.exec(text);
    if (match && match[1]) {
        return match[1].trim();
    }

    // Try to extract incomplete ```html block (missing closing ```)
    const incompleteMatch = /```html\s*\n?([\s\S]*)$/i.exec(text);
    if (incompleteMatch && incompleteMatch[1] && incompleteMatch[1].includes('<!DOCTYPE html>')) {
        return incompleteMatch[1].trim();
    }

    // Try to extract from any code block containing HTML
    const codeBlockRegex = /```\s*\n?([\s\S]*?)```/gi;
    const matches = [...text.matchAll(codeBlockRegex)];
    for (const m of matches) {
        const code = m[1];
        if (code.includes('<!DOCTYPE html>') || code.includes('<html') ||
            (code.includes('<body') && code.includes('</body>'))) {
            return code.trim();
        }
    }

    return null;
}

// Generate HTML preview
async function generateHTMLPreview(messageText) {
    const htmlCode = extractHTMLCode(messageText);

    if (!htmlCode) {
        alert('无法提取 HTML 代码');
        return;
    }

    try {
        const response = await fetch('/api/html-preview/create', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                html_content: htmlCode,
                title: 'AI 生成的 HTML'
            })
        });

        if (!response.ok) {
            throw new Error('Failed to create preview');
        }

        const data = await response.json();

        // Open preview in new tab
        const previewUrl = window.location.origin + data.preview_url;
        window.open(previewUrl, '_blank');

    } catch (error) {
        console.error('Generate preview error:', error);
        alert('生成预览失败: ' + error.message);
    }
}
