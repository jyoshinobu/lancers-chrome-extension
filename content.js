(() => {
  "use strict";

  const BUTTON_ID = "lancers-demand-collector-button";
  const STORAGE_KEY = "lancersDemandRecords";

  const oneLine = (element) =>
    (element?.textContent || "").replace(/\s+/g, " ").trim();

  const blockText = (element) => {
    const value = element?.innerText || element?.textContent || "";
    return value
      .replace(/\r/g, "")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n[ \t]+/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  };

  const firstInteger = (value) => {
    const match = String(value || "").match(/[\d,]+/);
    return match ? Number(match[0].replace(/,/g, "")) : null;
  };

  const canonicalUrl = () =>
    document.querySelector('link[rel="canonical"]')?.href || location.href;

  const projectIdFromUrl = (url) => {
    const match = String(url).match(/\/work\/detail\/(\d+)/);
    return match ? match[1] : "";
  };

  const extractTitle = () => {
    const heading = document.querySelector("h1.c-heading--lv1");
    if (!heading) return "";
    const clone = heading.cloneNode(true);
    clone.querySelectorAll(".c-heading__sub").forEach((node) => node.remove());
    return oneLine(clone);
  };

  const extractCategory = () => {
    const link = [...document.querySelectorAll("h1.c-heading--lv1 a")].find(
      (anchor) => anchor.href.includes("/work/search/")
    );
    return oneLine(link).replace(/\s*の仕事\s*$/, "");
  };

  const extractIndustry = () => {
    const subheading = oneLine(
      document.querySelector("h1.c-heading--lv1 .c-heading__sub")
    );
    const match = subheading.match(/\/\s*([^\]]+?)\s*\]?$/);
    return match ? match[1].trim() : "";
  };

  const extractBudget = () => {
    const values = [...document.querySelectorAll(".price-block .price-number")]
      .map((element) => firstInteger(oneLine(element)))
      .filter((value) => value !== null);
    return {
      budgetMinYen: values[0] ?? null,
      budgetMaxYen: values[1] ?? values[0] ?? null
    };
  };

  const extractSchedule = () => {
    const schedule = {};
    document
      .querySelectorAll(".p-work-detail-schedule__item")
      .forEach((item) => {
        const label = oneLine(
          item.querySelector(".p-work-detail-schedule__item__title")
        ).replace(/[：:]$/, "");
        const value = oneLine(
          item.querySelector(".p-work-detail-schedule__text")
        );
        if (label) schedule[label] = value;
      });
    return {
      recruitmentStart: schedule["開始"] || "",
      recruitmentDeadline: schedule["締切"] || "",
      desiredDelivery: schedule["希望納期"] || ""
    };
  };

  const extractMetrics = () => {
    const metrics = {
      proposalCount: null,
      favoriteCount: null,
      viewCount: null,
      inProgressCount: null,
      completedCount: null
    };
    const mappings = [
      ["提案数", "proposalCount"],
      ["お気に入り", "favoriteCount"],
      ["閲覧数", "viewCount"],
      ["進行中", "inProgressCount"],
      ["完了数", "completedCount"]
    ];
    document
      .querySelectorAll(".work_detail__proposal-status p")
      .forEach((element) => {
        const value = oneLine(element);
        const mapping = mappings.find(([label]) => value.startsWith(label));
        if (mapping) {
          // ラベルより前の数字を拾わないよう、ラベル以降だけを対象にする
          metrics[mapping[1]] = firstInteger(value.slice(mapping[0].length));
        }
      });
    return metrics;
  };

  const extractSummary = () => {
    const summary = document.querySelector(".c-2016-tableSummary");
    const status = oneLine(
      summary?.querySelector(
        ".tableSummary__col--time .c-heading, .tableSummary__col--time-project .c-heading"
      )
    );
    const winnerCount = firstInteger(
      oneLine(summary?.querySelector(".tableSummary__col--WinnerNum .c-heading"))
    );
    const recruitmentLine =
      [...(summary?.querySelectorAll(".tableSummary__col--WinnerNum p") || [])]
        .map(oneLine)
        .find((value) => value.includes("募集人数")) || "";
    const recruitmentIndex = recruitmentLine.indexOf("募集人数");
    const recruitmentCount = firstInteger(
      recruitmentIndex >= 0
        ? recruitmentLine.slice(recruitmentIndex + "募集人数".length)
        : recruitmentLine
    );
    const workType = oneLine(
      summary?.querySelector('[class*="c-badge--worktype"]') ||
        document.querySelector('[class*="c-badge--worktype"]')
    );
    return { status, winnerCount, recruitmentCount, workType };
  };

  const extractDescription = () => {
    const lists = [
      ...document.querySelectorAll(
        ".p-work-detail-lancer__postscript dl.c-definition-list"
      )
    ];
    const sections = lists.map((list) => ({
      label: oneLine(
        list.querySelector(".p-work-detail-lancer__postscript-term")
      ),
      text: blockText(
        list.querySelector(".p-work-detail-lancer__postscript-description")
      )
    }));
    return {
      description: sections[0]?.text || "",
      postscript: sections
        .slice(1)
        .map((section) => `${section.label}\n${section.text}`.trim())
        .join("\n\n"),
      detailSections: sections
    };
  };

  const extractClient = () => {
    const client = {
      clientName: oneLine(document.querySelector(".client_name a")),
      clientOrderRatePercent: null,
      clientAwardedCount: null,
      clientPostedCount: null,
      clientGoodReviewCount: null,
      clientBadReviewCount: null,
      clientVerifications: [
        ...document.querySelectorAll(
          ".p-work-detail-client-box-work-status__content-list-item"
        )
      ].map(oneLine)
    };

    document
      .querySelectorAll(".p-work-detail-client-box-feedback-info__col")
      .forEach((column) => {
        const title = oneLine(
          column.querySelector(".p-work-detail-client-box-feedback-info__title")
        );
        if (title === "発注率") {
          client.clientOrderRatePercent = firstInteger(
            oneLine(
              column.querySelector(
                ".p-work-detail-client-box-feedback-info__percent"
              )
            )
          );
          client.clientAwardedCount = firstInteger(
            oneLine(column.querySelector(".result_summary_awarded"))
          );
          client.clientPostedCount = firstInteger(
            oneLine(column.querySelector(".result_summary_posted"))
          );
        }
        if (title === "評価") {
          client.clientGoodReviewCount = firstInteger(
            oneLine(
              column.querySelector(
                ".p-work-detail-client-box-feedback-info__number-good"
              )
            )
          );
          client.clientBadReviewCount = firstInteger(
            oneLine(
              column.querySelector(
                ".p-work-detail-client-box-feedback-info__number-bad"
              )
            )
          );
        }
      });
    return client;
  };

  const warnSoftMissingFields = (record) => {
    const checks = [
      ["category", record.category],
      ["budgetMinYen", record.budgetMinYen],
      ["proposalCount", record.proposalCount],
      ["description", record.description],
      ["clientName", record.clientName]
    ];
    const missing = checks
      .filter(([, value]) => value === null || value === undefined || value === "")
      .map(([key]) => key);
    if (missing.length) {
      console.warn(
        "ランサーズ需要データ収集: 主要項目の一部を取得できませんでした:",
        missing.join(", ")
      );
    }
  };

  const collectRecord = () => {
    const sourceUrl = canonicalUrl();
    const projectId = projectIdFromUrl(sourceUrl);
    const title = extractTitle();
    if (!projectId || !title) {
      throw new Error("案件IDまたは案件名を取得できませんでした");
    }

    const record = {
      schemaVersion: 1,
      projectId,
      sourceUrl,
      title,
      category: extractCategory(),
      industry: extractIndustry(),
      ...extractSummary(),
      ...extractBudget(),
      ...extractSchedule(),
      ...extractMetrics(),
      tags: [...document.querySelectorAll("li.p-work-detail-tag")].map(oneLine),
      ...extractDescription(),
      ...extractClient(),
      capturedAt: new Date().toISOString()
    };
    warnSoftMissingFields(record);
    return record;
  };

  const saveRecord = async (record) => {
    const stored = await chrome.storage.local.get(STORAGE_KEY);
    const records = stored[STORAGE_KEY] || {};
    const previous = records[record.projectId];
    records[record.projectId] = {
      ...previous,
      ...record,
      firstCapturedAt: previous?.firstCapturedAt || record.capturedAt,
      lastCapturedAt: record.capturedAt,
      captureCount: (previous?.captureCount || 0) + 1
    };
    await chrome.storage.local.set({ [STORAGE_KEY]: records });
    return { updated: Boolean(previous), total: Object.keys(records).length };
  };

  const updateButton = (button, message, state = "normal") => {
    button.textContent = message;
    button.dataset.state = state;
  };

  const addButton = () => {
    if (document.getElementById(BUTTON_ID)) return;

    const style = document.createElement("style");
    style.textContent = `
      #${BUTTON_ID} {
        position: fixed;
        right: 22px;
        bottom: 22px;
        z-index: 2147483647;
        border: 0;
        border-radius: 999px;
        padding: 13px 20px;
        background: #176b5b;
        color: #fff;
        font: 700 14px/1.2 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        letter-spacing: .02em;
        box-shadow: 0 8px 24px rgba(16, 45, 39, .25);
        cursor: pointer;
      }
      #${BUTTON_ID}:hover { background: #105648; transform: translateY(-1px); }
      #${BUTTON_ID}:disabled { cursor: wait; opacity: .82; }
      #${BUTTON_ID}[data-state="success"] { background: #137333; }
      #${BUTTON_ID}[data-state="error"] { background: #b3261e; }
      @media (max-width: 680px) {
        #${BUTTON_ID} { right: 12px; bottom: 12px; padding: 12px 16px; }
      }
    `;
    document.documentElement.appendChild(style);

    const button = document.createElement("button");
    button.id = BUTTON_ID;
    button.type = "button";
    button.textContent = "案件データを保存";
    button.title = "この案件を拡張機能内へ保存します";

    let resetTimer = 0;

    button.addEventListener("click", async () => {
      if (button.disabled) return;
      window.clearTimeout(resetTimer);
      button.disabled = true;
      updateButton(button, "取得中…");
      try {
        const record = collectRecord();
        const result = await saveRecord(record);
        updateButton(
          button,
          `${result.updated ? "更新" : "保存"}完了・全${result.total}件`,
          "success"
        );
      } catch (error) {
        console.error("ランサーズ需要データ収集:", error);
        updateButton(button, "取得失敗", "error");
      }
      // 成功・失敗表示中も再クリック不可にする
      resetTimer = window.setTimeout(() => {
        button.disabled = false;
        updateButton(button, "案件データを保存");
      }, 2600);
    });

    document.body.appendChild(button);
  };

  addButton();
})();
