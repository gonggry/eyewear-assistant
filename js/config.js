// Optional integration. Use your own public browser configuration only.
window.APP_CONFIG = {
  appName: '配镜助手',
  cloud: { endpoint: '', oauthRelayBaseUrl: '', publishableKey: '' },
  /**
   * 首选模型。必须同时满足两点：
   *   1) 支持视觉输入（验光单识别依赖 supportsImages）
   *   2) 在应用可用的模型目录中存在
   * 需要更换时只改这一个字段，并在模型目录中确认 supportsImages 为 true。
   */
  model: 'deepseek-v4.1-flash',
  modelLabel: 'DeepSeek-V4.1-Flash',

  /**
   * 自动降级模型列表（按顺序尝试）。
   * 首选模型不可用时（额度用尽、服务暂时不可用等），自动改用它后面还能用的模型，
   * 页面上不必出现任何报错或重试操作。
   * 这里列出的模型都必须支持识图，否则验光单识别会失败。
   */
  fallbackModels: [
    { model: 'glm-5.3-flash', label: 'GLM-5.3-Flash' },
    { model: 'kimi-k2.6', label: 'Kimi-K2.6' },
    { model: 'step-5-preview', label: 'Step-5-Preview' },
  ],
};
