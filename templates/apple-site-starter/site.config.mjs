// Apple-Grade Static Site Configuration (Single Source of Truth)
// 弱模型/新手铁律：建站与改内容只需编辑本文件与替换 assets/photos/ 下的图片，严禁手改生成的 *.html 或破坏 desk/screen.css 布局。
// 多语言文案支持管道分隔："English|繁體中文|简体中文"（两语可写 "English|简体中文"，单语直接写文本）。

export default {
  brand: {
    nameEn: 'ApexShield',
    nameZh: '星盾精密',
    nameHk: '星盾精密',
    tagline: 'Precision marine fasteners engineered for decades.|為跨世代工程打造的船用級緊固系統。|为跨世代工程打造的船用级紧固系统。',
    domain: 'https://apexshield.example',
    email: 'sales@apexshield.example',
    location: 'Hong Kong · Shenzhen|香港 · 深圳|香港 · 深圳',
    copyright: '© 2026 ApexShield Precision Industrial. All rights reserved.|© 2026 星盾精密工業有限公司。保留所有權利。|© 2026 星盾精密工业有限公司。保留所有权利。'
  },

  // 可选行业皮肤预设：
  // 1) 'industrial-precision' — 工业科技 / 建材 / 机械外贸（玄武黑/浅灰 + 翡翠青强调色）
  // 2) 'consumer-studio'      — 消费电子 / 家居 / 跨境消费品（纯白/曜石黑 + 经典苹果蓝）
  // 3) 'atelier-editorial'    — 轻奢 / 工艺品 / 服装设计（暖米白/深炭灰 + 琥珀香槟）
  preset: 'industrial-precision',

  // 支持的语言列表（按先后顺序，第一项为默认语言）
  languages: ['en', 'zh-CN', 'zh-HK'],

  // 首屏 Hero 与交互式产品拆解台
  hero: {
    eyebrow: 'AISI 316 Marine Grade · Custom CNC|AISI 316 船用級不鏽鋼 · 來圖定制|AISI 316 船用级不锈钢 · 来图定制',
    title: 'Built to hold where salt never stops.|直面高鹽腐蝕，依然穩固如初。|直面高盐腐蚀，依然稳固如初。',
    summary: 'High-strength stainless steel anchors and anti-loosening assemblies engineered for coastal structures, solar mounts, and bridges.|面向沿海建築、光伏支架與橋樑工程的高強度不鏽鋼錨栓與防鬆組件，支援圖紙定制與小批量試樣。|面向沿海建筑、光伏支架与桥梁工程的高强度不锈钢锚栓与防松组件，支持图纸定制与小批量试样。',
    primaryCta: {
      label: 'Request a Sample|索取免費樣品|索取测试样品',
      href: 'contact.html'
    },
    secondaryCta: {
      label: 'Compare Systems|對比產品系列|对比产品系列',
      href: 'compare.html'
    },
    // 交互舞台多标签视图（若图片字段为 null 或文件不存在，构建器自动生成高质感自适应矢量工程图）
    stages: [
      {
        id: 'cutaway',
        tab: 'Structural Cutaway|結構剖面|结构剖面',
        code: 'SPEC-01 · A4-80',
        image: null,
        headline: 'Dual-wedge expansion with zero slip under vibration.|雙楔形膨脹咬合，高頻震動下零滑移。|双楔形膨胀咬合，高频震动下零滑移。',
        detail: 'Cold-forged AISI 316 core paired with a precision serrated sleeve keeps preload stable across cyclic coastal loads.|冷鐓成型 AISI 316 主體搭配精密鋸齒套筒，在沿海交變荷載下保持持久預緊力。|冷镦成型 AISI 316 主体搭配精密锯齿套筒，在沿海交变荷载下保持持久预紧力。',
        metrics: [
          { label: 'Salt Spray|中性鹽霧|中性盐雾', value: '≥ 1000 h' },
          { label: 'Tensile Grade|抗拉等級|抗拉等级', value: 'A4-80 (800 MPa)' },
          { label: 'Lead Time|打樣週期|打样周期', value: '7–10 Days' }
        ]
      },
      {
        id: 'coating',
        tab: 'Surface Passivation|表面鈍化工藝|表面钝化工艺',
        code: 'SPEC-02 · PASSIVATION',
        image: null,
        headline: 'Controlled nitric-free passivation for harsh marine climates.|無硝酸精密鈍化層，抵禦嚴苛海洋氣候。|无硝酸精密钝化层，抵御严苛海洋气候。',
        detail: 'Every batch undergoes full immersion passivation and optical thread inspection before export packing.|每批次出貨前均完成全浸鈍化與光學螺紋全檢，確保裝配一致性。|每批次出货前均完成全浸钝化与光学螺纹全检，确保装配一致性。',
        metrics: [
          { label: 'Thread Class|螺紋精度|螺纹精度', value: 'ISO 6g / 6H' },
          { label: 'Inspection|批次質檢|批次质检', value: '100% Optical' },
          { label: 'Traceability|批次追溯|批次追溯', value: 'Heat-Number' }
        ]
      },
      {
        id: 'custom',
        tab: 'OEM & Drawings|來圖定制|来图定制',
        code: 'SPEC-03 · OEM/ODM',
        image: null,
        headline: 'From STEP drawing to engineering sample in one direct workflow.|從三維圖紙到工程樣件，一條鏈路直達。|从三维图纸到工程样件，一条链路直达。',
        detail: 'Send CAD/STEP files directly to our engineering desk for manufacturability review, material certs, and pilot runs.|直接電郵發送 CAD/STEP 圖紙，獲取工藝評審、材質單與小批量試產支援。|直接邮件发送 CAD/STEP 图纸，获取工艺评审、材质单与小批量试产支持。',
        metrics: [
          { label: 'Formats|支援格式|支持格式', value: 'STEP / DXF / PDF' },
          { label: 'Tolerance|加工公差|加工公差', value: '±0.02 mm' },
          { label: 'Sample MOQ|試樣門檻|试样门槛', value: 'Small Batch' }
        ]
      }
    ]
  },

  // 核心产品系列（展示于首页、产品页与对比页）
  products: [
    {
      id: 'marine-wedge',
      badge: 'Flagship|旗艦主力|旗舰主力',
      name: 'AS-316 Wedge Anchor|AS-316 船用膨脹錨栓|AS-316 船用膨胀锚栓',
      summary: 'Heavy-duty concrete anchoring for piers, coastal rail, and desalination plants.|適用於碼頭、沿海軌道與海水淡化廠的重載混凝土錨固。|适用于码头、沿海轨道与海水淡化厂的重载混凝土锚固。',
      material: 'AISI 316 / A4-80',
      sizeRange: 'M8 – M24 (60–260 mm)',
      corrosion: '≥ 1000 h Neutral Salt Spray|≥ 1000 小時中性鹽霧|≥ 1000 小时中性盐雾',
      bestFor: 'Structural Concrete & Marine Piers|海工碼頭與重載混凝土結構|海工码头与重载混凝土结构',
      highlights: [
        'Precision cold-forged threads prevent galling during high-torque installation.|冷鐓精密螺紋設計，有效降低大扭矩安裝咬死風險。|冷镦精密螺纹设计，有效降低大扭矩安装咬死风险。',
        'Laser-etched head marking for instant on-site grade and embedment verification.|頭部雷射打標，現場一秒核驗材質等級與埋深。|头部激光打标，现场一秒核验材质等级与埋深。'
      ]
    },
    {
      id: 'solar-lock',
      badge: 'Anti-Loosening|防鬆系列|防松系列',
      name: 'AS-Lock Flange Set|AS-Lock 防鬆法蘭組件|AS-Lock 防松法兰组件',
      summary: 'Vibration-proof serrated flange bolts tailored for offshore and rooftop solar frames.|專為海上與屋面光伏支架打造的鋸齒防鬆法蘭螺栓套裝。|专为海上与屋面光伏支架打造的锯齿防松法兰螺栓套装。',
      material: 'AISI 316L / 304 Optional',
      sizeRange: 'M6 – M16 (20–120 mm)',
      corrosion: '≥ 1000 h (316L) / 500 h (304)|≥ 1000 小時 (316L)|≥ 1000 小时 (316L)',
      bestFor: 'Solar Racking & Wind-Loaded Frames|光伏支架與抗風壓框架|光伏支架与抗风压框架',
      highlights: [
        'Integrated serrated bearing face eliminates separate lock washers.|一體化鋸齒支承面，省去獨立防鬆墊圈裝配工時。|一体化锯齿支承面，省去独立防松垫圈装配工时。',
        'Pre-assembled kits packaged by bay or racking module.|支援按光伏陣列模組預裝分包出貨。|支持按光伏阵列模块预装分包出货。'
      ]
    },
    {
      id: 'custom-cnc',
      badge: 'Custom CNC|非標定制|非标定制',
      name: 'AS-Custom Machined Parts|AS-Custom 來圖精密件|AS-Custom 来图精密件',
      summary: 'Small-batch CNC turned shafts, studs, and specialty marine hardware built to print.|按圖紙加工的小批量數控軸件、雙頭螺柱與特種海工五金。|按图纸加工的小批量数控轴件、双头螺柱与特种海工五金。',
      material: '316 / 2205 Duplex / Titanium',
      sizeRange: 'Ø4 – Ø80 mm Custom',
      corrosion: 'Per Material Spec & Test Batch|依材質標準與批次檢驗|依材质标准与批次检验',
      bestFor: 'OEM Assemblies & Bridge Retrofits|OEM 設備配套與橋樑改造|OEM 设备配套与桥梁改造',
      highlights: [
        'Direct engineering feedback within 24 business hours of receiving drawings.|收到圖紙後 24 工作小時內提供可製造性回饋。|收到图纸后 24 工作小时内提供可制造性反馈。',
        'Batch dimensional inspection sheet delivered with every shipment.|每批隨貨附帶關鍵尺寸實測檢驗表。|每批随货附带关键尺寸实测检验表。'
      ]
    }
  ],

  // 应用场景横向画廊（Horizontal Rail）
  scenarios: [
    {
      tag: 'Marine Infrastructure|海洋基建|海洋基建',
      title: 'Coastal Ports & Seawalls|沿海港口與防波堤|沿海港口与防波堤',
      caption: 'Continuous splash-zone exposure demands verified 316 alloy integrity rather than surface plating alone.|浪濺區長期鹽霧沖刷，必須依靠本體 316 合金耐蝕能力而非單純表層鍍層。|浪溅区长期盐雾冲刷，必须依靠本体 316 合金耐蚀能力而非单纯表层镀层。'
    },
    {
      tag: 'Renewable Energy|新能源支架|新能源支架',
      title: 'Utility & Offshore Solar|大型與近海光伏電站|大型与近海光伏电站',
      caption: 'Pre-kitted flange assemblies cut field installation time while resisting 25-year thermal cycling.|預配法蘭防鬆套件大幅縮短現場安裝時間，從容應對 25 年冷熱循環。|预配法兰防松套件大幅缩短现场安装时间，从容应对 25 年冷热循环。'
    },
    {
      tag: 'Bridges & Tunnels|橋樑隧道|桥梁隧道',
      title: 'High-Vibration Transit|高震動軌道與橋樑|高振动轨道与桥梁',
      caption: 'Positive mechanical locking maintains clamp load under relentless rail and wind vibration.|機械咬合防鬆結構在持續軌道與風載震動下維持穩固夾緊力。|机械咬合防松结构在持续轨道与风载振动下维持稳固夹紧力。'
    },
    {
      tag: 'Industrial OEM|工業配套|工业配套',
      title: 'Custom Equipment Modules|精密設備 OEM 模組|精密设备 OEM 模块',
      caption: 'Tight-tolerance machined fasteners with consistent lot traceability for export machinery builders.|穩定批次追溯與精密公差控制，適配出口機械設備製造商。|稳定批次追溯与精密公差控制，适配出口机械设备制造商。'
    }
  ],

  // 博客/工程洞察区（用于与“客户对话 → 博客 → 独立站”日常流水线无缝衔接）
  insights: [
    {
      date: '2026-12-20',
      tag: 'Engineering Note|工程筆記|工程笔记',
      title: 'Why 304 fasteners fail early within 5 km of the coastline|為什麼距離海岸 5 公里內，304 緊固件容易提前失效？|为什么距离海岸 5 公里内，304 紧固件容易提前失效？',
      summary: 'Chloride ions break down standard passive films fast. Here is how buyers specify 316 vs. duplex stainless without overpaying.|氯離子會迅速擊穿普通鈍化膜。本文拆解採購工程師如何在 316 與雙相鋼之間做高性價比選型。|氯离子会迅速击穿普通钝化膜。本文拆解采购工程师如何在 316 与双相钢之间做高性价比选型。'
    },
    {
      date: '2026-12-12',
      tag: 'Buyer Guide|採購指南|采购指南',
      title: 'How to prevent stainless steel thread galling on site|現場安裝不鏽鋼螺栓時，如何徹底避免螺紋咬死？|现场安装不锈钢螺栓时，如何彻底避免螺纹咬死？',
      summary: 'Three practical field habits—torque speed, anti-seize selection, and mismatched alloy pairing—summarized from real contractor questions.|結合一線承包商高頻提問，總結轉速控制、防卡劑選型與螺母材質搭配三條實操建議。|结合一线承包商高频提问，总结转速控制、防卡剂选型与螺母材质搭配三条实操建议。'
    }
  ],

  // 品牌故事与品质原则（About 页）
  about: {
    intro: 'We engineer and supply traceable stainless fasteners for teams that cannot afford corrosion callbacks.|我們為拒絕腐蝕返工的工程團隊，提供可追溯的高強度不鏽鋼緊固方案。|我们为拒绝腐蚀返工的工程团队，提供可追溯的高强度不锈钢紧固方案。',
    pillars: [
      {
        num: '01',
        title: 'Material Truth First|材質真實可查|材质真实可查',
        body: 'We publish only verified batch test data and never substitute 304 for 316 to chase low unit bids.|僅披露已核實的批次檢測數據，絕不為了低價競爭而以 304 冒充 316。|仅披露已核实的批次检测数据，绝不为了低价竞争而以 304 冒充 316。'
      },
      {
        num: '02',
        title: 'Direct Engineering Desk|工程直連溝通|工程直连沟通',
        body: 'Your drawings and application questions go straight to technical reviewers, not scripted call centers.|您的圖紙與工況提問直達技術評審，而非照本宣科的客服話術。|您的图纸与工况提问直达技术评审，而非照本宣科的客服话术。'
      },
      {
        num: '03',
        title: 'Export-Ready Packaging|出口級包裝交付|出口级包装交付',
        body: 'Moisture-barrier cartons, heat-number labels, and palletized loads built for sea and air freight.|防潮內襯、爐批號標籤與標準棧板打包，適配海運與空運直發。|防潮内衬、炉批号标签与标准托盘打包，适配海运与空运直发。'
      }
    ]
  },

  // 常见问题（手风琴 FAQ）
  faqs: [
    [
      'Can we request physical samples before placing a bulk order?|大貨下單前可以申請實物樣品測試嗎？|大货下单前可以申请实物样品测试吗？',
      'Yes. Standard 316 anchors and flange sets are available for small-batch sample evaluation. Email us your target sizes and delivery city for confirmation.|可以。標準 316 錨栓與防鬆法蘭組件均支援小批量寄樣測試，請電郵告知目標規格與收件城市。|可以。标准 316 锚栓与防松法兰组件均支持小批量寄样测试，请邮件告知目标规格与收件城市。'
    ],
    [
      'Do you support custom dimensions from CAD drawings?|支援按 CAD 圖紙加工非標尺寸嗎？|支持按 CAD 图纸加工非标尺寸吗？',
      'Yes. Send STEP, DXF, or dimensioned PDF files via email. We review tolerances, material availability, and pilot quantities directly.|支援。透過電郵發送 STEP、DXF 或標註完整的 PDF 圖紙即可，我們將直接回饋公差可行性與打樣方案。|支持。通过邮件发送 STEP、DXF 或标注完整的 PDF 图纸即可，我们将直接反馈公差可行性与打样方案。'
    ],
    [
      'How do you verify corrosion resistance and alloy grade?|如何驗證耐腐蝕性能與合金牌號？|如何验证耐腐蚀性能与合金牌号？',
      'We track heat numbers per production lot and provide batch chemical composition and salt-spray reference reports upon request.|我們按生產爐批號全程追溯，可依訂單需求提供對應批次的化學成分與鹽霧測試參考報告。|我们按生产炉批号全程追溯，可依订单需求提供对应批次的化学成分与盐雾测试参考报告。'
    ],
    [
      'Why does the site use direct email instead of an online checkout cart?|為什麼官網採用直連電郵詢盤，而不是線上購物車？|为什么官网采用直连邮件询盘，而不是在线购物车？',
      'Engineering projects depend on load class, substrate, and delivery schedule. Direct email lets us confirm exact specifications before quoting.|工程採購高度依賴荷載等級、基材條件與交期，直接電郵溝通能確保報價與規格精準無誤。|工程采购高度依赖荷载等级、基材条件与交期，直接邮件沟通能确保报价与规格精准无误。'
    ]
  ]
}
