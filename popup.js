(() => {
  "use strict";

  const STORAGE_KEY = "lancersDemandRecords";
  const countElement = document.getElementById("record-count");
  const emptyMessage = document.getElementById("empty-message");
  const recentList = document.getElementById("recent-list");
  const statusElement = document.getElementById("status");
  const csvButton = document.getElementById("export-csv");
  const jsonButton = document.getElementById("export-json");
  const clearButton = document.getElementById("clear-records");

  let records = [];

  const setStatus = (message) => {
    statusElement.textContent = message;
  };

  const safeDate = (value) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : date.toLocaleString("ja-JP");
  };

  const render = () => {
    countElement.textContent = String(records.length);
    const hasRecords = records.length > 0;
    emptyMessage.hidden = hasRecords;
    recentList.hidden = !hasRecords;
    csvButton.disabled = !hasRecords;
    jsonButton.disabled = !hasRecords;
    clearButton.disabled = !hasRecords;
    recentList.replaceChildren();

    records.slice(0, 10).forEach((record) => {
      const item = document.createElement("li");
      const link = document.createElement("a");
      const meta = document.createElement("small");
      link.href = record.sourceUrl;
      link.target = "_blank";
      link.rel = "noreferrer";
      link.textContent = record.title || `案件 ${record.projectId}`;
      meta.textContent = `${record.projectId}・${safeDate(record.lastCapturedAt)}`;
      item.append(link, meta);
      recentList.appendChild(item);
    });
  };

  const loadRecords = async () => {
    const stored = await chrome.storage.local.get(STORAGE_KEY);
    records = Object.values(stored[STORAGE_KEY] || {}).sort((a, b) =>
      String(b.lastCapturedAt || "").localeCompare(String(a.lastCapturedAt || ""))
    );
    render();
  };

  const protectSpreadsheetCell = (value) => {
    let text = value === null || value === undefined ? "" : String(value);
    if (/^[=+\-@]/.test(text)) text = `'${text}`;
    return text;
  };

  const csvCell = (value) =>
    `"${protectSpreadsheetCell(value).replace(/"/g, '""')}"`;

  const csvRows = () => {
    const columns = [
      ["案件ID", "projectId"],
      ["案件名", "title"],
      ["カテゴリー", "category"],
      ["業種", "industry"],
      ["依頼形式", "workType"],
      ["募集状態", "status"],
      ["予算下限円", "budgetMinYen"],
      ["予算上限円", "budgetMaxYen"],
      ["募集開始", "recruitmentStart"],
      ["募集締切", "recruitmentDeadline"],
      ["希望納期", "desiredDelivery"],
      ["提案数", "proposalCount"],
      ["お気に入り数", "favoriteCount"],
      ["閲覧数", "viewCount"],
      ["当選人数", "winnerCount"],
      ["募集人数", "recruitmentCount"],
      ["進行中", "inProgressCount"],
      ["完了数", "completedCount"],
      ["条件タグ", "tags"],
      ["依頼本文", "description"],
      ["追記", "postscript"],
      ["発注者名", "clientName"],
      ["発注率％", "clientOrderRatePercent"],
      ["発注成立数", "clientAwardedCount"],
      ["掲載数", "clientPostedCount"],
      ["良い評価", "clientGoodReviewCount"],
      ["悪い評価", "clientBadReviewCount"],
      ["確認項目", "clientVerifications"],
      ["初回取得日時", "firstCapturedAt"],
      ["最終取得日時", "lastCapturedAt"],
      ["取得回数", "captureCount"],
      ["URL", "sourceUrl"]
    ];

    const header = columns.map(([label]) => csvCell(label)).join(",");
    const body = [...records]
      .reverse()
      .map((record) =>
        columns
          .map(([, key]) => {
            const value = Array.isArray(record[key])
              ? record[key].join(" | ")
              : record[key];
            return csvCell(value);
          })
          .join(",")
      );
    return [header, ...body].join("\r\n");
  };

  const download = (filename, content, mimeType) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const dayStamp = () =>
    new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Asia/Tokyo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    })
      .format(new Date())
      .replace(/-/g, "");

  csvButton.addEventListener("click", () => {
    download(
      `lancers-demand-${dayStamp()}.csv`,
      `\uFEFF${csvRows()}`,
      "text/csv;charset=utf-8"
    );
    setStatus("CSVを出力しました");
  });

  jsonButton.addEventListener("click", () => {
    download(
      `lancers-demand-${dayStamp()}.json`,
      JSON.stringify([...records].reverse(), null, 2),
      "application/json;charset=utf-8"
    );
    setStatus("JSONを出力しました");
  });

  clearButton.addEventListener("click", async () => {
    if (!window.confirm(`保存済みの${records.length}件をすべて削除しますか？`)) {
      return;
    }
    await chrome.storage.local.remove(STORAGE_KEY);
    records = [];
    render();
    setStatus("全データを削除しました");
  });

  loadRecords().catch((error) => {
    console.error(error);
    setStatus("保存データを読み込めませんでした");
  });
})();
