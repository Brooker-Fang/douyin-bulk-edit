class PopupController {
    constructor() {
        this.isTaskRunning = false;
        this.currentTab = null;
        this.init();
    }

    async init() {
        await this.getCurrentTab();
        this.bindEvents();
        this.loadSettings();
        this.checkPageStatus();
    }

    async getCurrentTab() {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        this.currentTab = tab;
    }

    bindEvents() {
        // 开始按钮
        document.getElementById('startBtn').addEventListener('click', () => {
            this.showConfirmDialog();
        });

        // 停止按钮
        document.getElementById('stopBtn').addEventListener('click', () => {
            this.stopTask();
        });

        // 前往页面按钮
        document.getElementById('goToPageBtn').addEventListener('click', () => {
            chrome.tabs.update(this.currentTab.id, {
                url: 'https://creator.douyin.com/creator-micro/content/manage'
            });
            window.close();
        });

        // 重新开始按钮
        document.getElementById('resetBtn').addEventListener('click', () => {
            this.resetUI();
        });

        // 设置切换
        document.getElementById('settingsToggle').addEventListener('click', () => {
            this.toggleSettings();
        });

        // 速度设置
        document.getElementById('speedSelect').addEventListener('change', (e) => {
            this.saveSettings({ speed: e.target.value });
        });

        // 批量数量设置
        document.getElementById('batchSizeSelect').addEventListener('change', (e) => {
            this.saveSettings({ batchSize: e.target.value });
        });

        // 测试按钮
        document.getElementById('testBtn').addEventListener('click', () => {
            this.testElements();
        });

        // 监听来自content script的消息
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            this.handleMessage(message);
        });
    }

    async loadSettings() {
        const result = await chrome.storage.sync.get(['speed', 'batchSize']);
        const speed = result.speed || 'medium';
        const batchSize = result.batchSize || '10';
        document.getElementById('speedSelect').value = speed;
        document.getElementById('batchSizeSelect').value = batchSize;
    }

    async saveSettings(settings) {
        await chrome.storage.sync.set(settings);
    }

    async checkPageStatus() {
        if (!this.currentTab || !this.currentTab.url.includes('creator.douyin.com')) {
            this.showWrongPage();
            return;
        }

        try {
            const response = await chrome.tabs.sendMessage(this.currentTab.id, {
                action: 'checkPage'
            });

            if (response && response.isCorrectPage) {
                this.showMainContent();
                this.updateStatus('success', '页面检测成功，可以开始操作');
                document.getElementById('startBtn').disabled = false;
            } else {
                this.showWrongPage();
            }
        } catch (error) {
            this.showWrongPage();
        }
    }

    showMainContent() {
        document.getElementById('mainContent').style.display = 'block';
        document.getElementById('wrongPage').style.display = 'none';
        document.getElementById('resultSection').style.display = 'none';
    }

    showWrongPage() {
        document.getElementById('mainContent').style.display = 'none';
        document.getElementById('wrongPage').style.display = 'block';
        document.getElementById('resultSection').style.display = 'none';
        this.updateStatus('error', '请前往抖音创作者中心内容管理页面');
    }

    showResult(success, message) {
        document.getElementById('mainContent').style.display = 'none';
        document.getElementById('wrongPage').style.display = 'none';
        document.getElementById('resultSection').style.display = 'block';
        
        const resultIcon = document.getElementById('resultIcon');
        const resultText = document.getElementById('resultText');
        
        if (success) {
            resultIcon.textContent = '✅';
            resultIcon.style.color = '#28a745';
        } else {
            resultIcon.textContent = '❌';
            resultIcon.style.color = '#dc3545';
        }
        
        resultText.textContent = message;
    }

    updateStatus(type, text) {
        const indicator = document.getElementById('statusIndicator');
        const statusText = document.getElementById('statusText');
        
        indicator.className = `status-indicator ${type}`;
        statusText.textContent = text;
    }

    toggleSettings() {
        const content = document.getElementById('settingsContent');
        const isVisible = content.style.display !== 'none';
        content.style.display = isVisible ? 'none' : 'block';
    }

    showConfirmDialog() {
        const confirmed = confirm(
            '您确定要将所有视频设置为"仅自己可见"吗？\n\n' +
            '⚠️ 此操作无法批量撤销，请谨慎操作！\n' +
            '建议先在少量视频上测试效果。'
        );

        if (confirmed) {
            this.startTask();
        }
    }

    async startTask() {
        this.isTaskRunning = true;
        document.getElementById('startBtn').style.display = 'none';
        document.getElementById('progressSection').style.display = 'block';
        
        this.updateStatus('success', '任务执行中...');
        this.updateProgress(0, '正在初始化...');

        const settings = await chrome.storage.sync.get(['speed', 'batchSize']);
        const speed = settings.speed || 'medium';
        const batchSize = settings.batchSize || '10';

        try {
            await chrome.tabs.sendMessage(this.currentTab.id, {
                action: 'startTask',
                speed: speed,
                batchSize: batchSize
            });
        } catch (error) {
            this.showResult(false, '启动任务失败，请刷新页面后重试');
        }
    }

    async stopTask() {
        this.isTaskRunning = false;
        
        try {
            await chrome.tabs.sendMessage(this.currentTab.id, {
                action: 'stopTask'
            });
        } catch (error) {
            console.error('停止任务失败:', error);
        }
        
        this.updateStatus('error', '任务已停止');
        this.resetUI();
    }

    resetUI() {
        this.isTaskRunning = false;
        document.getElementById('startBtn').style.display = 'block';
        document.getElementById('startBtn').disabled = false;
        document.getElementById('progressSection').style.display = 'none';
        this.updateProgress(0, '');
        this.showMainContent();
        this.checkPageStatus();
    }

    updateProgress(percentage, text) {
        document.getElementById('progressFill').style.width = `${percentage}%`;
        document.getElementById('progressText').textContent = text;
    }

    async testElements() {
        this.updateStatus('success', '正在测试元素查找...');
        
        try {
            await chrome.tabs.sendMessage(this.currentTab.id, {
                action: 'testElements'
            });
            this.updateStatus('success', '测试完成，请查看控制台日志');
        } catch (error) {
            this.updateStatus('error', '测试失败，请刷新页面后重试');
        }
    }

    handleMessage(message) {
        switch (message.action) {
            case 'updateProgress':
                this.updateProgress(message.percentage, message.text);
                break;
            case 'taskComplete':
                this.isTaskRunning = false;
                this.showResult(true, message.message);
                break;
            case 'taskError':
                this.isTaskRunning = false;
                this.showResult(false, message.message);
                break;
            case 'taskStopped':
                this.isTaskRunning = false;
                this.showResult(true, message.message);
                break;
        }
    }
}

// 初始化popup控制器
document.addEventListener('DOMContentLoaded', () => {
    new PopupController();
});