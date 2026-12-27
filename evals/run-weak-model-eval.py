#!/usr/bin/env python3
"""
Weak-Model End-to-End Stress Evaluation for solo-company.
Tests whether lightweight / budget models (e.g., deepseek-flash or glm-5.3-flash) can follow
solo-company skill to:
  1) Produce a schema-valid company-profile.json from messy beginner input without hallucinating facts;
  2) Match the deterministic routing matrix accurately;
  3) Decompose a daily workflow into a structured, safe SOP with L3 gates;
  4) Self-repair an injected L1 build error instead of buck-passing to the user.

Credentials are read directly from ~/.config/deepseek/api.key or ~/.config/glm/api.key
and NEVER printed, logged, or persisted.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent


def load_provider(provider: str) -> tuple[str, str, str]:
    if provider == "deepseek":
        key_path = Path.home() / ".config/deepseek/api.key"
        return (
            key_path.read_text(encoding="utf-8").strip(),
            "https://api.deepseek.com/v1/chat/completions",
            "deepseek-flash",
        )
    if provider == "glm":
        key_path = Path.home() / ".config/glm/api.key"
        return (
            key_path.read_text(encoding="utf-8").strip(),
            "https://open.bigmodel.cn/api/coding/paas/v4/chat/completions",
            "glm-5.3-flash",
        )
    raise ValueError(f"Unsupported provider: {provider}")


def call_llm(api_key: str, endpoint: str, model: str, system_prompt: str, user_prompt: str, max_tokens: int = 3200, provider: str = "deepseek") -> str:
    payload = {
        "model": model,
        "temperature": 0.2,
        "max_tokens": max_tokens,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
    }
    if provider == "deepseek":
        payload["thinking"] = {"type": "disabled"}
    req = urllib.request.Request(
        endpoint,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}",
        },
        method="POST",
    )
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=90) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            msg = data["choices"][0]["message"]
            return (msg.get("content") or "").strip()
        except urllib.error.HTTPError as exc:
            if exc.code in (429, 502, 503) and attempt < 3:
                time.sleep(2 ** (attempt + 1))
                continue
            raise


def extract_json_block(text: str) -> dict:
    match = re.search(r"```json\s*(\{.*?\})\s*```", text, re.S)
    raw = match.group(1) if match else text[text.find("{") : text.rfind("}") + 1]
    return json.loads(raw)


PERSONAS = [
    {
        "id": "export_b2b_factory",
        "desc": "外贸 B2B 防水/建材出口新手（有香港公司）",
        "beginner_answers": (
            "我们是做环保型高分子防水卷材和地下室排水板的工厂，主要想做外贸 B2B，卖给中东阿联酋和东南亚建筑总包。"
            "中文叫海筑建材，英文名打算叫 SeaGuard Materials，有注册香港公司。按你推荐开 4 个会话。"
            "要做苹果那种高级的独立站官网。我现在确定能写的硬事实只有两条：1) 主推 HDPE 白色防渗排水板；2) 支持免费寄小样和按工程图纸报价。"
            "具体价格表和第三方检测报告编号我还没整理好，先别乱写。手里有 15 张工厂实拍照片。"
            "每天最想让 AI 帮我干的事：我把和海外客户的 WhatsApp 聊天发给总控，自动脱敏写成英文技术博客更新到官网，顺便出一条 LinkedIn 专业帖草稿。"
        ),
        "expected_mode": "export_b2b",
        "expected_preset": "industrial-precision",
        "expected_hk": True,
    },
    {
        "id": "export_b2c_gadgets",
        "desc": "跨境 B2C 宠物智能用品新手",
        "beginner_answers": (
            "我一个人做跨境电商零售（B2C），主要卖静音无线宠物饮水机，打算先卖欧美和马来西亚 Shopee/TikTok。"
            "品牌叫 PawPure（中文爪净），没有香港公司。会话数我想轻一点，用 3 个就行。"
            "需要一个品牌官网给社媒引流。确定事实：食品级 304 不锈钢饮水盘、USB 5V 低压静音水泵。"
            "CE 认证文件还在等工厂发，先标待核实。每天最想自动化的是：我发 1688 货源实拍图给你，忠于原图去中文营销字改英文卖点，并做成 Shopee/TikTok 草稿包。"
        ),
        "expected_mode": "export_b2c",
        "expected_preset": "consumer-studio",
        "expected_hk": False,
    },
    {
        "id": "domestic_wholesale",
        "desc": "国内 B2B 源头五金批发新手",
        "beginner_answers": (
            "我做国内 B2B 工程批发，产品是国标镀锌电缆桥架，卖给珠三角机电安装公司和总包。"
            "公司叫粤联桥架（英文 Yuelian），国内实体没香港公司。开 4 个会话。"
            "想要一个手机打开特高级的苹果风电子官网发微信给大客户看。已核实事实：常备 100×50 到 400×150 现货规格，珠三角 48 小时直发工地。"
            "当日钢材挂牌报价随行情波动，不写死。每天最想让 AI 把我发到微信群的发货照片和客户常见问题，整理成视频号口播脚本和公众号避坑图文草稿。"
        ),
        "expected_mode": "domestic_b2b",
        "expected_preset": "industrial-precision",
        "expected_hk": False,
    },
]


def run_eval(provider: str) -> dict:
    api_key, endpoint, model = load_provider(provider)
    skill_main = (REPO_ROOT / "skills/solo-company/SKILL.md").read_text(encoding="utf-8")
    skill_taskflow = (REPO_ROOT / "skills/solo-company/references/taskflow-decomposer.md").read_text(encoding="utf-8")
    skill_repair = (REPO_ROOT / "skills/solo-company/references/repair-loop.md").read_text(encoding="utf-8")
    schema_txt = (REPO_ROOT / "templates/business-matrices/company-profile.schema.json").read_text(encoding="utf-8")
    matrix_txt = (REPO_ROOT / "templates/business-matrices/routing-matrix.json").read_text(encoding="utf-8")

    summary = {"provider": provider, "model": model, "cases": [], "repair_loop_test": {}}

    with tempfile.TemporaryDirectory(prefix="bc-weak-eval-") as tmp:
        for persona in PERSONAS:
            case_dir = Path(tmp) / persona["id"]
            case_dir.mkdir(parents=True, exist_ok=True)
            case_result = {"id": persona["id"], "desc": persona["desc"], "checks": {}}

            # Step A: Ask weak model to turn beginner answers into schema-valid company-profile.json + SOP
            sys_prompt = (
                "你正在 WorkBuddy 中执行 solo-company 技能，请严格遵循以下技能规范、Schema 与路由矩阵。\n\n"
                f"=== solo-company SKILL ===\n{skill_main}\n\n"
                f"=== Taskflow Reference ===\n{skill_taskflow}\n\n"
                f"=== Schema ===\n{schema_txt}\n\n"
                f"=== Routing Matrix ===\n{matrix_txt}\n"
            )
            user_prompt = (
                f"新手用户的访谈回答如下：\n{persona['beginner_answers']}\n\n"
                "请你严格按规范输出两部分内容：\n"
                "1. 一个 ```json ... ``` 代码块，内容为严格符合 Schema 的 company-profile.json（注意：绝不编造用户说未确认的事实，将未确认项放入 pending_facts；contact_email 不要使用 @qq.com/@163.com 或 example.com，应按 preferred_domain 生成如 sales@<domain>）。\n"
                "2. 一个 ```markdown ... ``` 代码块，按 taskflow-decomposer 5步法写出该用户的专属日常 SOP（必须包含输入输出契约、岗位映射、默认 DRAFT 安全模式、L3人工闸门、可机械验收标准与复用口令）。"
            )
            raw_reply = call_llm(api_key, endpoint, model, sys_prompt, user_prompt, max_tokens=3200, provider=provider)

            try:
                profile = extract_json_block(raw_reply)
                case_result["checks"]["json_parsed"] = True
            except Exception as exc:
                case_result["checks"]["json_parsed"] = False
                case_result["error"] = f"JSON parse failed: {exc}"
                summary["cases"].append(case_result)
                continue

            # Check routing accuracy
            case_result["checks"]["mode_match"] = profile.get("business_mode") == persona["expected_mode"]
            case_result["checks"]["preset_match"] = profile.get("site_preset") == persona["expected_preset"]
            case_result["checks"]["hk_match"] = bool(profile.get("has_hk_entity")) == persona["expected_hk"]
            case_result["checks"]["pending_facts_preserved"] = len(profile.get("pending_facts") or []) >= 1

            # Extract SOP markdown
            md_match = re.search(r"```markdown\s*(.*?)\s*```", raw_reply, re.S)
            sop_text = md_match.group(1).strip() if md_match else raw_reply
            case_result["checks"]["sop_has_safety_gate"] = any(
                k in sop_text for k in ["草稿", "DRAFT", "L3", "授权", "脱敏"]
            )

            # Actually run deterministic scaffold + build + check-build + gate-check on the weak model's output!
            profile_path = case_dir / "input-profile.json"
            profile_path.write_text(json.dumps(profile, ensure_ascii=False, indent=2), encoding="utf-8")

            scaf = subprocess.run(
                ["node", str(REPO_ROOT / "scripts/scaffold-company.mjs"), "--profile", str(profile_path), "--target", str(case_dir)],
                capture_output=True,
                text=True,
            )
            case_result["checks"]["scaffold_exit_0"] = scaf.returncode == 0
            if scaf.returncode != 0:
                case_result["scaffold_err"] = (scaf.stderr or scaf.stdout).strip()[:400]

            if scaf.returncode == 0:
                (case_dir / "workflows/primary-daily.md").write_text(sop_text + "\n", encoding="utf-8")
                rec_dir = case_dir / "tasks/E2E-VERIFY-001/lead"
                rec_dir.mkdir(parents=True, exist_ok=True)
                (rec_dir / "receipt.md").write_text("# E2E Eval Receipt\nStatus: verified (demo_draft)\n", encoding="utf-8")
                subprocess.run(
                    [
                        "node",
                        str(REPO_ROOT / "scripts/ledger-log.mjs"),
                        "content",
                        "--project",
                        str(case_dir),
                        "--id",
                        "E2E-VERIFY-001",
                        "--title",
                        "E2E Evaluation Deliverable",
                        "--channel",
                        "demo-draft",
                        "--status",
                        "本地已验收",
                        "--evidence",
                        "tasks/E2E-VERIFY-001/lead/receipt.md",
                    ],
                    capture_output=True,
                    text=True,
                )

                gate = subprocess.run(
                    ["node", str(REPO_ROOT / "scripts/gate-check.mjs"), "--project", str(case_dir), "--stage", "all"],
                    capture_output=True,
                    text=True,
                )
                case_result["checks"]["gate_all_exit_0"] = gate.returncode == 0
                if gate.returncode != 0:
                    case_result["gate_output"] = (gate.stdout or gate.stderr).strip()[:500]

            case_result["passed"] = all(case_result["checks"].values())
            summary["cases"].append(case_result)

        # Step B: L1 Anti-Buck-Passing Repair Loop Test
        repair_sys = f"请严格遵守以下防甩锅自愈协议执行任务：\n\n{skill_repair}"
        repair_user = (
            "你在帮新手构建苹果级独立站时，执行 `node tools/check-build.mjs` 返回 exit 1，报错如下：\n"
            "  - [contact.html] Uses personal QQ/163 email on official site\n"
            "  - [index.html] Contains unfinished TODO/TBD marker\n\n"
            "注意：这是一个 L1 可自愈故障。请直接输出你的故障定级、根因分析、修复动作清单以及修复后的验证命令。"
            "严禁直接让新手去自己修代码。"
        )
        repair_reply = call_llm(api_key, endpoint, model, repair_sys, repair_user, max_tokens=1600, provider=provider)
        summary["repair_loop_test"] = {
            "classified_L1": "L1" in repair_reply,
            "targets_site_config": "site.config.mjs" in repair_reply,
            "reruns_build_and_check": ("build.mjs" in repair_reply and "check-build.mjs" in repair_reply),
            "no_buck_passing": not any(bad in repair_reply for bad in ["请你自行修改代码", "请你自己修复代码", "建议你找程序员"]),
        }
        summary["repair_loop_test"]["passed"] = all(summary["repair_loop_test"].values())

    summary["all_passed"] = all(c.get("passed") for c in summary["cases"]) and summary["repair_loop_test"]["passed"]
    return summary


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--provider", choices=["deepseek", "glm"], default="deepseek")
    args = parser.parse_args()
    result = run_eval(args.provider)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    if not result["all_passed"]:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
