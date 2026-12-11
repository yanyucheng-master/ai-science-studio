(() => {
  "use strict";
  const action = (name, value = "") => window.prompt("masterlab-android/" + name, value);
  window.masterLabAndroid = Object.freeze({
    saveMarkdown(name, text) {
      action("export", JSON.stringify({ name, text }));
    },
    back() {
      // 先收起展开的下拉列表，再关弹窗、实验库页面
      if (window.MasterLabMenuSelect?.open) { window.MasterLabMenuSelect.close(); return true; }
      const dialog = Array.from(document.querySelectorAll("dialog[open]")).pop();
      if (dialog) { dialog.close(); return true; }
      const library = document.querySelector("#phoneLibrary:not([hidden]) .pl-back");
      if (library) { library.click(); return true; }
      const close = document.querySelector("#apiKeyModal.show #apiKeyModalClose, #physicsPresetDropdown.show");
      if (close) {
        if (close.id === "physicsPresetDropdown") document.querySelector("#physicsPresetToggle").click();
        else close.click();
        return true;
      }
      if (document.body.classList.contains("ai-tutor-route")) {
        document.querySelector("#aiTutorBackButton").click();
        return true;
      }
      if (document.querySelector(".immersive-mode")) {
        document.querySelector("#fullscreenButton").click();
        return true;
      }
      const experimentBack = document.querySelector(".phone-back");
      if (experimentBack && document.body.matches(".phone-lab:not(.awaiting-generation):not(.ai-tutor-route)")) {
        experimentBack.click();
        return true;
      }
      return false;
    }
  });
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "检查安装包更新";
  button.addEventListener("click", () => action("update"));
  const toolbar = document.querySelector(".announcements-toolbar");
  toolbar.append(button);

  // 最近一次生成实验时烧瓶用的是视频还是静态标志（brand-motion.js 发出），便于在真机上核对，不连电脑也能看到原因。
  const flaskNote = document.createElement("p");
  flaskNote.className = "announcements-storage-note";
  flaskNote.hidden = true;
  toolbar.after(flaskNote);
  const reasons = { timeout: "起播超过 1 秒", alpha: "系统内核不支持透明视频", error: "视频解码失败", load: "视频加载失败",
    play: "视频无法播放", missing: "视频仍在加载", unavailable: "视频不可用", off: "已开启减少动态效果" };
  const webView = (navigator.userAgent.match(/Chrome\/(\d+)/) || [])[1];
  window.addEventListener("masterlab:flask-mode", event => {
    const { mode, reason } = event.detail || {};
    flaskNote.textContent = (mode === "video" ? "最近一次生成：烧瓶动画正常播放" :
      `最近一次生成：使用静态烧瓶（${reasons[reason] || reason || "原因未知"}）`) + (webView ? ` · WebView ${webView}` : "");
    flaskNote.hidden = false;
  });
})();
