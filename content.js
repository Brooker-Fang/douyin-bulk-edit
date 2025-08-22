class DouyinContentHelper {
    constructor() {
        this.isRunning = false;
        this.shouldStop = false;
        this.processedCount = 0;
        this.targetCount = 0;
        this.speedConfig = {
            slow: 5000,
            medium: 3000,
            fast: 1000
        };
        this.currentSpeed = 3000;
        this.batchSize = 10;
        
        this.init();
    }

    init() {
        // 监听来自popup的消息
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            this.handleMessage(message, sendResponse);
            return true; // 保持消息通道开放
        });
    }

    handleMessage(message, sendResponse) {
        switch (message.action) {
            case 'checkPage':
                sendResponse({ isCorrectPage: this.isCorrectPage() });
                break;
            case 'startTask':
                console.log('收到startTask消息:', message);
                this.currentSpeed = this.speedConfig[message.speed] || 3000;
                this.batchSize = message.batchSize === 'all' ? 'all' : parseInt(message.batchSize) || 10;
                this.startTask();
                sendResponse({ success: true });
                break;
            case 'stopTask':
                this.stopTask();
                sendResponse({ success: true });
                break;
            case 'testElements':
                this.testElementFinding();
                sendResponse({ success: true });
                break;
        }
    }

    isCorrectPage() {
        return window.location.href.includes('creator.douyin.com/creator-micro/content/manage') ||
               window.location.href.includes('creator.douyin.com') && 
               document.querySelector('[data-testid="content-manage"]') !== null;
    }

    testElementFinding() {
        console.log('=== 测试元素查找功能 ===');
        
        // 获取所有设置权限按钮
        this.getAllSettingsButtons();
    }

    getAllSettingsButtons() {
        console.log('=== 获取所有设置权限按钮 ===');
        
        // 查找页面中所有的 .op-btn-ILGveS 按钮元素
        const allOpBtnElements = document.querySelectorAll('.op-btn-ILGveS');
        
        console.log(`找到 ${allOpBtnElements.length} 个 .op-btn-ILGveS 元素`);
        
        if (allOpBtnElements.length === 0) {
            console.log('❌ 未找到任何 .op-btn-ILGveS 按钮元素');
            return [];
        }
        
        // 筛选出包含"设置权限"文本且不是私密视频的按钮
        const settingsButtons = [];
        
        allOpBtnElements.forEach((button, index) => {
            // 检查是否包含"设置权限"文本
            const hasSettingsText = this.checkButtonByText(button, '设置权限');
            
            if (hasSettingsText) {
                // 检查下一个div元素是否有"作品置顶"文本
                const nextButton = allOpBtnElements[index + 1];
                const hasTopButton = this.checkButtonByText(nextButton, '作品置顶');
                
                if (hasTopButton) {
                    // 有"作品置顶"按钮说明视频是公开的，需要设置为私密
                    settingsButtons.push(button);
                    // 高亮显示需要处理的设置权限按钮
                    button.style.border = '3px solid red';
                    button.style.backgroundColor = 'yellow';
                } else {
                    // 没有"作品置顶"按钮说明视频已经是私密的，跳过
                    // 用绿色边框标记已私密的按钮
                    button.style.border = '2px solid green';
                    button.style.backgroundColor = 'lightgreen';
                }
            } else {
                // 用蓝色边框标记其他按钮
                button.style.border = '2px solid blue';
                button.style.backgroundColor = 'lightblue';
            }
        });
        
        console.log(`=== 筛选结果 ===`);
        console.log(`总共找到 ${allOpBtnElements.length} 个 .op-btn-ILGveS 元素`);
        console.log(`其中包含"设置权限"文本的有 ${Array.from(allOpBtnElements).filter(btn => btn.textContent?.includes('设置权限')).length} 个`);
        console.log(`需要处理的按钮有 ${settingsButtons.length} 个`);
        
        // 打印所有元素的详细信息
        console.log(`=== allOpBtnElements 详细信息 ===`);
        console.log('allOpBtnElements:', allOpBtnElements);
        
        console.log(`=== settingsButtons 详细信息 ===`);
        console.log('settingsButtons:', settingsButtons);
        settingsButtons.forEach((element, index) => {
            console.log(`settingsButtons[${index}]:`, element);
            console.log(`  文本: "${element.textContent?.trim() || ''}"`);
            console.log(`  HTML: ${element.outerHTML.substring(0, 100)}...`);
        });
        
        // 5秒后移除高亮
        setTimeout(() => {
            allOpBtnElements.forEach(button => {
                button.style.border = '';
                button.style.backgroundColor = '';
            });
        }, 5000);
        
        return settingsButtons;
    }

    checkButtonByText(element, buttonText) {
        if (!element) {
            console.log(`❌ 传入的元素为空，无法检查"${buttonText}"`);
            return false;
        }
        
        console.log(`检查元素是否包含"${buttonText}"文本...`);
        console.log('检查的元素:', element);
        
        // 直接检查元素的文本内容
        const elementText = element.textContent?.trim() || '';
        console.log(`元素文本内容: "${elementText}"`);
        
        if (elementText === buttonText || elementText.includes(buttonText)) {
            console.log(`✓ 找到"${buttonText}"文本`);
            return true;
        }
        
        console.log(`❌ 未找到"${buttonText}"文本`);
        return false;
    }

    async startTask() {
        if (this.isRunning) return;
        
        this.isRunning = true;
        this.shouldStop = false;
        this.processedCount = 0;

        console.log(`=== 开始任务 ===`);
        console.log(`批量数量: ${this.batchSize}`);
        console.log(`操作速度: ${this.currentSpeed}ms`);

        try {
            // 等待页面加载
            await this.waitForPageLoad();
            
            // 计算目标处理数量
            this.targetCount = this.batchSize === 'all' ? 999 : parseInt(this.batchSize);
            console.log(`目标处理数量: ${this.targetCount}`);

            // 开始处理按钮
            await this.processVideos();
            
        } catch (error) {
            console.error('任务执行错误:', error);
            this.sendMessage('taskError', { message: `任务执行失败: ${error.message}` });
        } finally {
            this.isRunning = false;
        }
    }

    stopTask() {
        this.shouldStop = true;
        this.isRunning = false;
        
        const message = `任务已停止，已处理 ${this.processedCount} 个视频`;
        this.sendMessage('taskStopped', { message });
    }

    async waitForPageLoad() {
        return new Promise((resolve) => {
            const checkLoad = () => {
                if (document.readyState === 'complete') {
                    setTimeout(() => {
                        const hasContent = document.querySelector('tbody, [class*="table"], [class*="list"]');
                        if (hasContent) {
                            resolve();
                        } else {
                            setTimeout(checkLoad, 1000);
                        }
                    }, 1000);
                } else {
                    setTimeout(checkLoad, 500);
                }
            };
            checkLoad();
        });
    }

    async processVideos() {
        console.log(`=== 开始批量处理 ===`);
        
        // 获取所有真正的设置权限按钮
        const settingsButtons = this.getAllSettingsButtons();
        
        if (settingsButtons.length === 0) {
            throw new Error('未找到任何设置权限按钮');
        }
        
        console.log(`找到 ${settingsButtons.length} 个设置权限按钮`);
        
        // 计算实际处理数量
        const actualTargetCount = this.batchSize === 'all' ? settingsButtons.length : Math.min(this.targetCount, settingsButtons.length);
        console.log(`将处理 ${actualTargetCount} 个按钮`);
        
        // 循环处理每个按钮
        for (let i = 0; i < actualTargetCount && !this.shouldStop; i++) {
            const button = settingsButtons[i];
            console.log(`=== 处理第 ${i + 1} 个设置权限按钮 ===`);
            
            try {
                // 滚动到按钮位置
                button.scrollIntoView({ behavior: 'smooth', block: 'center' });
                await this.delay(800);
                
                // 处理单个按钮
                const result = await this.processSettingsButton(button, i);
                
                // 更新进度
                this.processedCount++;
                const percentage = Math.round((this.processedCount / actualTargetCount) * 100);
                
                let statusText = '';
                if (result === true) {
                    statusText = '成功处理';
                } else {
                    statusText = '处理失败';
                }
                
                this.sendMessage('updateProgress', {
                    percentage,
                    text: `已处理 ${this.processedCount}/${actualTargetCount} 个按钮 (${statusText})`
                });
                
                console.log(`第 ${i + 1} 个按钮${statusText}`);
                
                // 延时
                if (i < actualTargetCount - 1) {
                    console.log(`等待 ${this.currentSpeed}ms 后处理下一个按钮...`);
                    await this.delay(this.currentSpeed);
                }
                
            } catch (error) {
                console.error(`处理按钮 ${i + 1} 时出错:`, error);
                this.processedCount++;
                
                this.sendMessage('updateProgress', {
                    percentage: Math.round((this.processedCount / actualTargetCount) * 100),
                    text: `已处理 ${this.processedCount}/${actualTargetCount} 个按钮 (出错)`
                });
            }
        }
        
        if (!this.shouldStop) {
            this.sendMessage('taskComplete', {
                message: `任务完成！已处理 ${this.processedCount} 个按钮`
            });
            
            // 任务完成后自动刷新页面
            console.log('任务完成，3秒后自动刷新页面...');
            setTimeout(() => {
                console.log('正在刷新页面...');
                window.location.reload();
            }, 3000);
        }
    }

    async processSettingsButton(button, index) {
        console.log(`开始处理第 ${index + 1} 个设置权限按钮`);
        console.log('按钮元素:', button);
        
        try {
            // 1. 点击设置权限按钮
            console.log('点击设置权限按钮...');
            button.click();
            
            // 等待弹窗出现
            await this.delay(2000);
            
            // 2. 查找并点击"仅自己可见"选项
            const privacyOption = this.findPrivacyOptionSpan();
            if (!privacyOption) {
                console.warn(`未找到"仅自己可见"选项`);
                await this.closeModal();
                return false;
            }
            
            console.log('点击"仅自己可见"选项...');
            privacyOption.click();
            
            // 等待选项生效
            await this.delay(1000);
            
            // 3. 查找保存按钮
            const saveButton = this.findSaveButtonInModal();
            if (!saveButton) {
                console.warn(`未找到保存按钮`);
                await this.closeModal();
                return false;
            }
            
            // 4. 点击保存按钮
            console.log('点击保存按钮...');
            saveButton.click();
            
            // 等待操作完成
            await this.delay(2000);
            
            console.log(`第 ${index + 1} 个按钮处理完成`);
            return true;
            
        } catch (error) {
            console.error(`处理按钮时出错:`, error);
            await this.closeModal();
            return false;
        }
    }

    findPrivacyOptionSpan() {
        console.log('查找"仅自己可见"span标签...');
        
        // 查找所有 span 元素
        const spanElements = document.querySelectorAll('span');
        console.log(`找到 ${spanElements.length} 个 span 元素`);
        
        // 筛选出文本为"仅自己可见"的span
        for (let i = 0; i < spanElements.length; i++) {
            const span = spanElements[i];
            const text = span.textContent?.trim() || '';
            
            if (text === '仅自己可见') {
                console.log(`检查span ${i + 1}: 文本="${text}"`);
                console.log('span元素:', span);
                console.log(`HTML: ${span.outerHTML}`);
                
                // 检查span是否可见
                const rect = span.getBoundingClientRect();
                const style = window.getComputedStyle(span);
                
                if (rect.width > 0 && rect.height > 0 && style.display !== 'none' && style.visibility !== 'hidden') {
                    console.log('✓ 找到可见的"仅自己可见"span标签!');
                    return span;
                } else {
                    console.log('❌ "仅自己可见"span标签不可见');
                }
            }
        }
        
        console.log('❌ 未找到文本为"仅自己可见"的span标签');
        return null;
    }

    findSaveButtonInModal() {
        console.log('查找弹窗中的保存按钮...');
        
        // 查找所有 .button-dhlUZE 元素
        const buttonElements = document.querySelectorAll('.button-dhlUZE');
        console.log(`找到 ${buttonElements.length} 个 .button-dhlUZE 元素`);
        
        if (buttonElements.length === 0) {
            console.log('❌ 未找到任何 .button-dhlUZE 元素');
            return null;
        }
        
        // 筛选出文本为"保存"的按钮
        for (let i = 0; i < buttonElements.length; i++) {
            const btn = buttonElements[i];
            const text = btn.textContent?.trim() || '';
            
            console.log(`检查按钮 ${i + 1}: 文本="${text}"`);
            console.log('按钮元素:', btn);
            console.log(`HTML: ${btn.outerHTML}`);
            
            if (text === '保存') {
                console.log('✓ 找到保存按钮!');
                
                // 检查按钮是否可见
                const rect = btn.getBoundingClientRect();
                const style = window.getComputedStyle(btn);
                
                if (rect.width > 0 && rect.height > 0 && style.display !== 'none' && style.visibility !== 'hidden') {
                    console.log('✓ 保存按钮可见，返回此按钮');
                    return btn;
                } else {
                    console.log('❌ 保存按钮不可见');
                }
            }
        }
        
        console.log('❌ 未找到文本为"保存"的按钮');
        return null;
    }

    async closeModal() {
        console.log('尝试关闭弹窗...');
        
        // 查找关闭按钮
        const closeSelectors = [
            '[class*="close"]',
            '[class*="cancel"]',
            '[aria-label*="关闭"]',
            '.ant-modal-close'
        ];
        
        for (const selector of closeSelectors) {
            const closeButton = document.querySelector(selector);
            if (closeButton && this.isElementVisible(closeButton)) {
                console.log('找到关闭按钮，点击关闭');
                closeButton.click();
                await this.delay(500);
                return;
            }
        }
        
        // 查找取消按钮
        const allButtons = document.querySelectorAll('button');
        for (const button of allButtons) {
            const text = button.textContent?.trim() || '';
            if ((text === '取消' || text === '关闭') && this.isElementVisible(button)) {
                console.log('找到取消按钮，点击关闭');
                button.click();
                await this.delay(500);
                return;
            }
        }
        
        // 按ESC键
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        await this.delay(500);
    }

    isElementVisible(element) {
        if (!element) return false;
        
        const rect = element.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return false;
        
        const style = window.getComputedStyle(element);
        return style.display !== 'none' && style.visibility !== 'hidden';
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    sendMessage(action, data = {}) {
        chrome.runtime.sendMessage({
            action,
            ...data
        });
    }
}

// 初始化内容脚本
new DouyinContentHelper();