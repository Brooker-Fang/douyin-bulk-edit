// 后台脚本 - 处理插件的生命周期和消息传递

chrome.runtime.onInstalled.addListener((details) => {
    if (details.reason === 'install') {
        console.log('抖音内容助手插件已安装');
        
        // 设置默认配置
        chrome.storage.sync.set({
            speed: 'medium',
            firstRun: true
        });
    }
    
    // 创建右键菜单
    chrome.contextMenus.create({
        id: "openDouyinCreator",
        title: "打开抖音内容助手",
        contexts: ["all"]
    });
});

// 监听右键菜单点击事件
chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId === "openDouyinCreator") {
        // 打开扩展的popup页面
        chrome.action.openPopup();
    }
});

// 监听标签页更新，检查是否在抖音创作者中心
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (changeInfo.status === 'complete' && tab.url) {
        if (tab.url.includes('creator.douyin.com')) {
            // 在抖音创作者中心页面，可以显示页面动作图标
            chrome.action.setIcon({
                tabId: tabId,
                path: {
                    "16": "icons/icon16.png",
                    "32": "icons/icon32.png",
                    "48": "icons/icon48.png",
                    "128": "icons/icon128.png"
                }
            });
            
            chrome.action.setTitle({
                tabId: tabId,
                title: "抖音内容助手 - 点击开始批量操作"
            });
        } else {
            // 在其他页面，显示灰色图标
            chrome.action.setTitle({
                tabId: tabId,
                title: "抖音内容助手 - 请前往抖音创作者中心"
            });
        }
    }
});

// 处理来自content script和popup的消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    console.log('Background收到消息:', message);
    
    switch (message.action) {
        case 'taskProgress':
            // 可以在这里记录任务进度或发送通知
            break;
        case 'taskComplete':
            // 任务完成时的处理
            try {
                chrome.notifications.create({
                    type: 'basic',
                    iconUrl: 'icons/icon48.png',
                    title: '抖音内容助手',
                    message: message.message || '批量操作已完成'
                });
            } catch (error) {
                console.log('通知创建失败:', error);
            }
            break;
        case 'taskError':
            // 任务出错时的处理
            try {
                chrome.notifications.create({
                    type: 'basic',
                    iconUrl: 'icons/icon48.png',
                    title: '抖音内容助手',
                    message: message.message || '操作过程中出现错误'
                });
            } catch (error) {
                console.log('通知创建失败:', error);
            }
            break;
    }
    
    sendResponse({ received: true });
});

// 处理插件图标点击事件
chrome.action.onClicked.addListener((tab) => {
    // 这个事件在有popup的情况下不会触发
    // 但保留作为备用
    if (tab.url && tab.url.includes('creator.douyin.com')) {
        chrome.tabs.sendMessage(tab.id, { action: 'togglePlugin' });
    }
});