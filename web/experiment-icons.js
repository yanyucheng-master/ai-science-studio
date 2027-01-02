/* 实验图标（2026-12-07）：手机实验库与收藏列表共用的单色线条图标。
   - 24×24 网格，1.8 线宽，圆头圆角，与收藏卡片原有的学科图标同一画法。
   - 以 CSS 遮罩使用：图标只决定形状，颜色由使用处的学科色决定（--fav-ink）。
   - 键与 index.html 预设菜单的 data-preset、通用模板 id 一致；遗传实验共用一个图标；查不到时回退到学科图标。 */
(() => {
  "use strict";

  const ICONS = Object.freeze({
    jouleHeating: "<path d='M4 17V6h16v11H4'/><path d='m7 11 2-3 2 6 2-6 2 6 2-3M9 20h6'/>",
    // ---------- 物理 ----------
    brake: "<path d='M3 16v-3l2.5-3.5h6l3 3.5h2.3a1.2 1.2 0 0 1 1.2 1.2V16'/><path d='M8.2 16h4.6'/><circle cx='6.5' cy='16.4' r='1.7'/><circle cx='14.5' cy='16.4' r='1.7'/><path d='M21 7v11'/>",
    solenoid: "<path d='M3 17.2h4.2M16.8 17.2H21'/><ellipse cx='7.2' cy='12' rx='1.6' ry='5.2'/><ellipse cx='10.4' cy='12' rx='1.6' ry='5.2'/><ellipse cx='13.6' cy='12' rx='1.6' ry='5.2'/><ellipse cx='16.8' cy='12' rx='1.6' ry='5.2'/>",
    boardSlider: "<path d='M2 20.5h20'/><rect x='3' y='15' width='18' height='3' rx='.8'/><rect x='5' y='9.6' width='5.4' height='5.4' rx='.8'/><path d='M12.6 12.3h7m-2.5-2.5 2.5 2.5-2.5 2.5'/>",
    projectile: "<path d='M2 8.2h6.5V21M2 21h20'/><circle cx='9' cy='6.3' r='1.6'/><path d='M10.4 8.2c4.1.6 7.4 4.4 9.4 11.3' stroke-dasharray='2.2 2.1'/>",
    circuit: "<path d='M4 19V6h3.6M16.4 6H20v3.4M20 14.6V19h-6.5M10.5 19H4'/><rect x='7.6' y='4.4' width='8.8' height='3.2' rx='.6'/><circle cx='20' cy='12' r='2.6'/><path d='m19 13.1 2-2.1'/><path d='M10.5 16.6v4.8M13.5 17.6v2.8'/>",
    lever: "<path d='M2.5 9.5h19'/><path d='m12 9.5-3.2 6.5h6.4z'/><path d='M7.5 19h9'/><path d='M5 9.5v2.3'/><rect x='3.4' y='11.8' width='3.2' height='3.2' rx='.5'/><path d='M18.5 9.5v1.6'/><rect x='16.3' y='11.1' width='4.4' height='4.4' rx='.5'/>",
    lens: "<path d='M12 3.2c2.3 2.7 2.3 14.9 0 17.6-2.3-2.7-2.3-14.9 0-17.6z'/><path d='M2.5 7.5H12l7.5 4.5M2.5 16.5H12l7.5-4.5'/><circle cx='20' cy='12' r='1.1' fill='black'/>",
    buoyancy: "<path d='M4 9v10.5A1.5 1.5 0 0 0 5.5 21h13a1.5 1.5 0 0 0 1.5-1.5V9'/><path d='M4 13c1.3-.8 2.7-.8 4 0s2.7.8 4 0 2.7-.8 4 0 2.7.8 4 0'/><path d='M12 2.5v7.3'/><rect x='9' y='9.8' width='6' height='6.6' rx='.8'/>",
    friction: "<path d='M2 17h20'/><path d='m4.5 17-2 2.6m6-2.6-2 2.6m6-2.6-2 2.6m6-2.6-2 2.6m6-2.6-2 2.6'/><rect x='4.5' y='10.4' width='7.6' height='6.6' rx='.8'/><path d='M12.1 13.7h8.6m-2.5-2.5 2.5 2.5-2.5 2.5'/>",
    lampPower: "<path d='M12 2.8a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2v1.4h5v-1.4c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 2.8z'/><path d='M9.5 20.4h5'/><path d='m10 10.4 1 1.4 1-1.4 1 1.4 1-1.4'/>",
    parallelCircuit: "<path d='M5 5v13M19 5v13M5 5h4.5M14.5 5H19M5 11.2h4.5M14.5 11.2H19M5 18h5.5M13.5 18H19'/><rect x='9.5' y='3.5' width='5' height='3' rx='.6'/><rect x='9.5' y='9.7' width='5' height='3' rx='.6'/><path d='M10.5 15.6v4.8M13.5 16.6v2.8'/>",
    planeMirror: "<path d='M12 2.5v19'/><path d='m12 7.5 2-2m-2 6.5 2-2m-2 6.5 2-2'/><path d='M6 19.5V8.5m-2.3 2.3L6 8.5l2.3 2.3'/><path d='M18 19.5V8.5' stroke-dasharray='2 1.9'/><path d='m15.7 10.8 2.3-2.3 2.3 2.3'/>",
    seriesCircuit: "<path d='M4 19V6h1.2M9.8 6h4.4M18.8 6H20v13h-6.5M10.5 19H4'/><rect x='5.2' y='4.4' width='4.6' height='3.2' rx='.6'/><rect x='14.2' y='4.4' width='4.6' height='3.2' rx='.6'/><path d='M10.5 16.6v4.8M13.5 17.6v2.8'/>",
    heatBalance: "<path d='M9.6 14V5.2a2.4 2.4 0 0 1 4.8 0V14a4.2 4.2 0 1 1-4.8 0z'/><path d='M12 9v7.6'/><circle cx='12' cy='17.4' r='1.6' fill='black'/><path d='M17 6h2.5M17 9h2.5M17 12h2.5'/>",
    liquidPressure: "<path d='M4 3.5V19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V3.5'/><path d='M4 7.5h12'/><path d='M16 10.5h2.4M16 14h3.8M16 17.5h5.4'/>",
    efficiency: "<path d='M6 2.8h12M12 2.8v2.7'/><circle cx='12' cy='8.5' r='3'/><path d='M9 8.5v6M15 8.5v11'/><rect x='6.9' y='14.5' width='4.2' height='4.6' rx='.6'/><path d='m13.3 17.6 1.7 2 1.7-2'/>",
    sound: "<path d='M3.5 9.5v5H7l4.5 4v-13L7 9.5H3.5z'/><path d='M15 9a4 4 0 0 1 0 6M17.8 6.3a7.6 7.6 0 0 1 0 11.4'/>",
    cartSpeed: "<path d='M2.5 12.5 21.5 19M2.5 12.5V19h19'/><rect x='6' y='8.2' width='6.5' height='3.6' rx='.8' transform='rotate(19 9 10)'/><circle cx='18' cy='6.5' r='3.7'/><path d='M18 4.6v1.9l1.3 1M18 2.8V1.8'/>",
    massVolume: "<path d='M4 3v17h17'/><path d='M4 20 19 6'/><circle cx='8.5' cy='15.8' r='1.1' fill='black'/><circle cx='12.5' cy='12.1' r='1.1' fill='black'/><circle cx='16.5' cy='8.3' r='1.1' fill='black'/>",
    massVolumeLab: "<path d='M4 3v17h17'/><path d='M4 20 19 6'/><circle cx='8.5' cy='15.8' r='1.1' fill='black'/><circle cx='12.5' cy='12.1' r='1.1' fill='black'/><circle cx='16.5' cy='8.3' r='1.1' fill='black'/>",
    solidDensity: "<path d='M8 2.5v16A2.5 2.5 0 0 0 10.5 21h3a2.5 2.5 0 0 0 2.5-2.5v-16'/><path d='M8 9.5h8M13 5.5h3M13 13h3'/><path d='m9.8 19 .6-2.6 2-1.1 1.8 1.4-.3 2.3z' fill='black'/>",
    brineDensity: "<path d='M4 5v5.5A1.5 1.5 0 0 0 5.5 12h4a1.5 1.5 0 0 0 1.5-1.5V5M4 8h7'/><path d='M14.5 6v12.5A2.5 2.5 0 0 0 17 21h.5a2.5 2.5 0 0 0 2.5-2.5V6M14.5 13H20M17.5 9.5H20'/><path d='M4 16h6m-2-2 2 2-2 2'/>",
    gravityMass: "<rect x='8' y='2.5' width='8' height='9' rx='1.4'/><path d='M10.5 5.5h3M10.5 8h3M12 11.5v2.3'/><rect x='9' y='13.8' width='6' height='2.8' rx='.5'/><rect x='9' y='17.6' width='6' height='2.8' rx='.5'/><path d='M20 9v9m-2-2 2 2 2-2'/>",
    gravityMassLab: "<rect x='8' y='2.5' width='8' height='9' rx='1.4'/><path d='M10.5 5.5h3M10.5 8h3M12 11.5v2.3'/><rect x='9' y='13.8' width='6' height='2.8' rx='.5'/><rect x='9' y='17.6' width='6' height='2.8' rx='.5'/><path d='M20 9v9m-2-2 2 2 2-2'/>",
    buoyancyFactors: "<path d='M3 9.5v10A1.5 1.5 0 0 0 4.5 21h9a1.5 1.5 0 0 0 1.5-1.5v-10M3 13h12'/><path d='M9 2.5v6.5'/><rect x='6.6' y='9' width='4.8' height='7.5' rx='.6'/><path d='M20 18V7m-2.3 2.3L20 7l2.3 2.3'/>",
    buoyancyLab: "<path d='M3 9.5v10A1.5 1.5 0 0 0 4.5 21h9a1.5 1.5 0 0 0 1.5-1.5v-10M3 13h12'/><path d='M9 2.5v6.5'/><rect x='6.6' y='9' width='4.8' height='7.5' rx='.6'/><path d='M20 18V7m-2.3 2.3L20 7l2.3 2.3'/>",
    lightReflection: "<path d='M2.5 18.5h19M5 21l2-2.5M10 21l2-2.5M15 21l2-2.5'/><path d='m4.5 6 7.5 12.5L19.5 6'/><path d='m17.8 6.4 1.7-.4.4 1.8'/><path d='M12 18V4.5' stroke-dasharray='2 2'/>",
    reflectionLab: "<path d='M2.5 18.5h19M5 21l2-2.5M10 21l2-2.5M15 21l2-2.5'/><path d='m4.5 6 7.5 12.5L19.5 6'/><path d='m17.8 6.4 1.7-.4.4 1.8'/><path d='M12 18V4.5' stroke-dasharray='2 2'/>",
    rulerReading: "<path d='M2.5 12.5h19v6.5h-19Z'/><path d='M6 12.5v3M9 12.5v2M12 12.5v3M15 12.5v2M18 12.5v3'/><path d='M4 8.5h11l4 1.2-4 1.2H4Z' transform='translate(0 -2.4)'/>",
    stopwatchReading: "<circle cx='12' cy='13.5' r='8'/><path d='M10 2.5h4M12 2.5v3M12 13.5V8.5M12 13.5l2.8 1.8'/><path d='m18.2 6.4 1.3-1.3'/>",
    thermometerReading: "<path d='M9.5 14.5V4.8a2.5 2.5 0 0 1 5 0v9.7a4 4 0 1 1-5 0Z'/><path d='M12 9v7'/><circle cx='12' cy='17.7' r='1.5' fill='black'/><path d='M17.5 5h2.5M17.5 8.5H20M17.5 12H20'/>",
    balanceReading: "<path d='M12 5v14M7.5 20.5h9M4.5 8h15'/><path d='M1.8 13h5.4a2.7 2.7 0 0 1-5.4 0ZM16.8 13h5.4a2.7 2.7 0 0 1-5.4 0Z'/><path d='M4.5 8v5M19.5 8v5'/><circle cx='12' cy='4' r='1.2' fill='black'/>",
    springScaleReading: "<rect x='8' y='4.5' width='8' height='12' rx='1.5'/><path d='M12 2v2.5M12 16.5v2.2a1.7 1.7 0 1 1-1.7 1.7'/><path d='M10 7.5h1.5M10 10h1.5M10 12.5h1.5M13 11.2h2'/>",
    waterBoiling: "<path d='M5 5v10.5A1.5 1.5 0 0 0 6.5 17h11a1.5 1.5 0 0 0 1.5-1.5V5M5 8.5h14'/><circle cx='9' cy='13.5' r='1'/><circle cx='12.5' cy='11.5' r='1.3'/><circle cx='15.5' cy='14' r='.9'/><path d='M12 18.8c-1.6 1.6-1 3 0 3.2 1-.2 1.6-1.6 0-3.2Z'/>",
    magneticField: "<rect x='7' y='10' width='10' height='4'/><path d='M12 10v4'/><path d='M17 12c4-1 4-8-5-8s-9 7-5 8M17 12c4 1 4 8-5 8s-9-7-5-8'/><path d='m10.8 2.8 1.4 1.2-1.4 1.2M10.8 18.8l1.4 1.2-1.4 1.2'/>",
    inductionCurrent: "<path d='M12 4H7.5A4.5 4.5 0 0 0 3 8.5v7A4.5 4.5 0 0 0 7.5 20H12v-4H8a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1h4Z'/><path d='M10 14.5l5-5'/><path d='M15.5 9.5H21M10 14.5h11'/><path d='m18 5.5 2.5 0M19 4l1.5 1.5L19 7'/>",
    twoForceBalance: "<rect x='8' y='9' width='8' height='5' rx='1'/><circle cx='10' cy='15.5' r='1.3'/><circle cx='14' cy='15.5' r='1.3'/><path d='M8 11.5H2.5m2-2-2 2 2 2M16 11.5h5.5m-2-2 2 2-2 2'/><path d='M4 18.5h16'/>",
    leverBalance: "<path d='M2.5 8h19'/><path d='m12 8-3 11h6Z'/><path d='M5 8v3M18.5 8v3'/><rect x='3.5' y='11' width='3' height='3'/><rect x='3.5' y='14' width='3' height='3'/><rect x='17' y='11' width='3' height='3'/>",
    rheostatUse: "<rect x='3' y='13' width='18' height='4.5' rx='1'/><path d='M6 13v4.5M9 13v4.5M12 13v4.5M15 13v4.5M18 13v4.5'/><path d='M3 7h18'/><path d='M13.5 5.5v7.5m-1.8-2 1.8 2 1.8-2'/>",
    tapeVelocity: "<path d='M2.5 13.5h19v5h-19Z'/><path d='M5 16h.01M7 16h.01M10 16h.01M14 16h.01M19 16h.01'/><path d='M8 5.5h6v3.5M14 9v2.5m-1.5-1.5L14 11.5l1.5-1.5'/>",
    springForce: "<path d='M4 3.5h16'/><path d='M12 3.5v2l-3 1.2 6 1.8-6 1.8 6 1.8-6 1.8 3 1.2v2.4'/><rect x='9.5' y='17.5' width='5' height='3.5' rx='.5'/>",
    forceComposition: "<path d='M5 20 9 7m-2 2 2-2 .8 2.7'/><path d='M5 20h12m-2.2-2 2.2 2-2.2 2'/><path d='M5 20 21 7m-3 .3L21 7l-.8 2.8'/><path d='M9 7h12l-4 13' stroke-dasharray='2 2'/>",
    accelerationLab: "<path d='M2.5 17.5 21.5 14.5'/><rect x='9' y='10' width='7' height='3.5' rx='.8' transform='rotate(-9 12 12)'/><path d='M9.5 12H3.5v6'/><rect x='2' y='18' width='3' height='3'/><path d='M12 6.5H6m2-2-2 2 2 2'/>",
    cartMotion: "<path d='M2.5 16.5h15'/><rect x='5' y='11' width='8' height='3.5' rx='.8'/><circle cx='7' cy='15.3' r='1.1'/><circle cx='11' cy='15.3' r='1.1'/><path d='M13 12.8h6.5v4'/><circle cx='18.7' cy='13.6' r='1.1'/><rect x='18' y='17' width='3' height='3.5'/><path d='M4 8 12 4m-3 0h3v2.8'/>",
    freeFall: "<path d='M5 21V3M3 21h6M5 5h4'/><rect x='9' y='3.5' width='6' height='4' rx='.8'/><path d='M12 2v11'/><rect x='10' y='13' width='4' height='4' rx='.5'/><path d='M18.5 9v10m-2-2.2 2 2.2 2-2.2'/>",
    projectileLab: "<path d='M2.5 3.5 7 7.5h3'/><circle cx='10.5' cy='5.3' r='1.6'/><path d='M12.5 6.5c4 .8 6.300 5 7.500 11' stroke-dasharray='2 2'/><path d='M8 20.500h13M8 10.500v10'/><path d='M8 14h7.500' stroke-dasharray='1.500 1.800'/>",
    centripetalForce: "<path d='M3 12.500h8M14 12.500h7M7 6v11M17.500 9v8'/><circle cx='4' cy='11' r='1.500'/><circle cx='20.500' cy='11' r='1.500'/><path d='M4 17h6M15.500 17h4M4 20h15.500'/><path d='M5.500 6h3M16 9h3'/>",
    energyConservation: "<path d='M5 3v10'/><rect x='3' y='13' width='4' height='4' rx='.5'/><path d='M3.500 5.500H5M3.500 8H5M3.500 10.500H5'/><path d='M11 20.500h10M13 20.500V9h2.500v11.500M17 20.500V6h2.500v14.500'/><path d='M11.500 4.500h4m-1.500-1.500 1.500 1.500-1.500 1.500'/>",
    capacitorCharge: "<path d='M2.5 12h7.500M14 12h7.500M10 5.500v13M14 5.500v13'/><path d='M5 7.500h3M6.500 6v3M16 7.500h3'/>",
    wireFactors: "<path d='M2.500 6h6' stroke-width='1.600'/><path d='M2.500 12h19' stroke-width='1.600'/><path d='M2.500 18h6' stroke-width='4'/><path d='M12 18h9.500' stroke-dasharray='2 2'/><path d='M12 6h9.500' stroke-dasharray='2 2'/>",
    caliperReading: "<path d='M2.500 7h19v4h-19Z'/><path d='M4 11v8l2.500-3v-5M12 11v5l2.500 3v-8'/><path d='M5 7V4M13.500 7V4M8 9h.01M11 9h.01M17 9h.01'/>",
    micrometerReading: "<path d='M4 6v5a6 6 0 0 0 11 3.500V9'/><path d='M4 8h3.500M15 6.500h3v4h-3ZM18 5.500h4v6h-4Z'/><path d='M9.500 8.500H15'/>",
    resistivityLab: "<path d='M2.500 8c2-4 3 4 5 0s3 4 5 0 3 4 5 0 2-2 4 0'/><path d='M3 14v5M21 14v5M3 16.500h18m-2.500-2 2.500 2-2.500 2M5.500 14.500 3 16.500l2.500 2'/>",
    multimeterReading: "<rect x='5' y='2.500' width='14' height='19' rx='2'/><path d='M7.500 10a5 5 0 0 1 9 0M12 10l2-3.500'/><circle cx='12' cy='16' r='2.800'/><path d='m12 16 1.500-1.800'/>",
    batteryEmf: "<path d='M2.500 8h6M8.500 4v8M11.500 6v4M11.500 8h10'/><path d='M4 21V13.500M3 20h17'/><path d='m5 14.500 13 4'/>",
    momentumLab: "<path d='M2.500 19h19M4 16h6l-1-4H5ZM14 16h6l-1-4h-4Z'/><path d='M7 12V9.500M17 12V9.500'/><path d='M4 6h6m-2-2 2 2-2 2M14 6h6m-2-2 2 2-2 2'/>",
    refractiveIndex: "<path d='M3 8.500h18M3 16h18'/><path d='m5 3 5.500 5.500 3 7.500 5 5'/><path d='M10.500 4v9' stroke-dasharray='1.500 1.800'/>",
    doubleSlit: "<path d='M6 3v6M6 10.800v2.400M6 15v6'/><path d='M6 10 18 5M6 14l12 5M6 10l12 8M6 14l12-8'/><path d='M19.500 4v2.500M19.500 9v2M19.500 13v2M19.500 17.500V20'/>",
    oilFilm: "<path d='M3 4h18v16H3Z'/><path d='M9 4v16M15 4v16M3 9.500h18M3 15h18' stroke-width='.9'/><path d='M12 6.500c4 0 6 2.500 5.500 6s-3 5-6 5-5.500-2-5-5.500 2-5.500 5.500-5.500Z'/>",
    boyleLab: "<path d='M4 7v13h7V7M4 13h7M7.500 13V3M5.500 3h4'/><circle cx='17' cy='10' r='4.500'/><path d='m17 10 2-2.300M11 18h6v-3.500'/>",
    lenzLab: "<path d='M5 3h5v7H5ZM5 6.500h5'/><path d='M3 14c0-1.500 9-1.500 9 0s-9 1.500-9 3 9 1.500 9 0M3 17v2c0 1.500 9 1.500 9 0'/><circle cx='18' cy='10' r='3.500'/><path d='m18 11.500-1.200-3M12 14h6v-.5'/>",
    transformerLab: "<path d='M5 4h14v16H5ZM9 8h6v8H9Z'/><path d='M3.500 9.500h7M3.500 12h7M3.500 14.500h7M13.500 10.500h7M13.500 13.500h7'/>",
    sensorResistor: "<circle cx='14' cy='14' r='6'/><path d='M10.500 12h6v2.300h-5v2.200h6M3 14h5M20 14h2'/><path d='m4 3 4 4m-2.500.3L8 7l.3-2.500M9.500 2l3 4'/>",
    doorAlarm: "<path d='M4 21V3h9v18M2.500 21h12M10.500 12h.01'/><path d='M17 9a4 4 0 0 1 0 6M19.500 6.500a7.500 7.500 0 0 1 0 11'/>",
    lightSwitch: "<path d='M5 21V7a3 3 0 0 1 3-3h3v2M8.500 9a2.500 2.500 0 0 1 5 0ZM3 21h4'/><path d='M8.500 12 7 16M13.500 12l1.500 4M11 12v4'/><path d='M20 4a4.500 4.500 0 1 0 1.500 7.500A5 5 0 0 1 20 4Z'/>",
    resistanceMeasure: "<rect x='8.5' y='15' width='7' height='4' rx='.5'/><path d='M3 17h5.5M15.5 17H21'/><path d='M5 17V8h4.5M19 17V8h-4.5'/><circle cx='12' cy='8' r='3.5'/><path d='m10.6 6.6 1.4 3 1.4-3'/>",
    seriesWiring: "<path d='M3 18V6h6M12 6h9v12h-4.5M3 18h2.5M11.5 18h1'/><path d='M9 3.5v5M12 4.8v2.4'/><circle cx='8.5' cy='18' r='3'/><path d='m6.4 15.9 4.2 4.2m0-4.2-4.2 4.2'/><path d='m12.8 18 3.6-3'/><circle cx='17' cy='18' r='.8' fill='black'/>",
    parallelWiring: "<path d='M3 4h6M12 4h9M9 1.8v4.4M12 2.8v2.4'/><path d='M3 4v15h5.5M21 4v15h-5.5M3 11.5h5.5M15.5 11.5H21'/><circle cx='12' cy='11.5' r='2.9'/><path d='m10 9.5 4 4m0-4-4 4'/><circle cx='12' cy='19' r='2.9'/><path d='m10 17 4 4m0-4-4 4'/>",
    ammeterReading: "<path d='M3 17.5a9 9 0 0 1 18 0Z'/><path d='m12 17.5 4-6.2M5.6 12.6l1.3.9M12 8.5v1.7M18.4 12.6l-1.3.9'/><path d='M6 21h.01M12 21h.01M18 21h.01'/>",
    voltmeterReading: "<path d='M3 17.5a9 9 0 0 1 18 0Z'/><path d='m12 17.5 4-6.2M5.6 12.6l1.3.9M12 8.5v1.7M18.4 12.6l-1.3.9'/><path d='M7 21h10'/>",
    seriesLaws: "<path d='M3.5 7H6M11 7h2M18 7h2.5v11H14M10 18H3.5V7'/><circle cx='8.5' cy='7' r='2.5'/><path d='m6.8 5.3 3.4 3.4m0-3.4L6.8 8.7'/><circle cx='15.5' cy='7' r='2.5'/><path d='m13.8 5.3 3.4 3.4m0-3.4-3.4 3.4'/><path d='M10 15.6v4.8M14 16.6v2.8'/>",
    seriesLawsLab: "<path d='M3.5 7H6M11 7h2M18 7h2.5v11H14M10 18H3.5V7'/><circle cx='8.5' cy='7' r='2.5'/><path d='m6.8 5.3 3.4 3.4m0-3.4L6.8 8.7'/><circle cx='15.5' cy='7' r='2.5'/><path d='m13.8 5.3 3.4 3.4m0-3.4-3.4 3.4'/><path d='M10 15.6v4.8M14 16.6v2.8'/>",
    parallelLaws: "<path d='M4.5 4v14.5h6M13.5 18.5h6V4M4.5 4H9.5M14.5 4h5M4.5 11.5h5M14.5 11.5h5'/><circle cx='12' cy='4' r='2.5'/><path d='m10.3 2.3 3.4 3.4m0-3.4-3.4 3.4'/><circle cx='12' cy='11.5' r='2.5'/><path d='m10.3 9.8 3.4 3.4m0-3.4-3.4 3.4'/><path d='M10.5 16.1v4.8M13.5 17.1v2.8'/>",
    parallelLawsLab: "<path d='M4.5 4v14.5h6M13.5 18.5h6V4M4.5 4H9.5M14.5 4h5M4.5 11.5h5M14.5 11.5h5'/><circle cx='12' cy='4' r='2.5'/><path d='m10.3 2.3 3.4 3.4m0-3.4-3.4 3.4'/><circle cx='12' cy='11.5' r='2.5'/><path d='m10.3 9.8 3.4 3.4m0-3.4-3.4 3.4'/><path d='M10.5 16.1v4.8M13.5 17.1v2.8'/>",
    // ---------- 化学 ----------
    feCuSO4: "<path d='M5 4h14M6 4v14a3 3 0 0 0 3 3h6a3 3 0 0 0 3-3V4'/><path d='M6 11h12'/><path d='M12 2v14.5M10.3 2h3.4'/><circle cx='10.4' cy='14.6' r='.75' fill='black'/><circle cx='13.6' cy='13' r='.75' fill='black'/>",
    caco3Hcl: "<path d='M9.5 3h5M10.5 3v6.2L5.2 18.6A1.6 1.6 0 0 0 6.6 21h10.8a1.6 1.6 0 0 0 1.4-2.4L13.5 9.2V3'/><rect x='8' y='17.7' width='2.4' height='1.6' rx='.3' fill='black'/><rect x='13.4' y='17.9' width='2.6' height='1.4' rx='.3' fill='black'/><circle cx='11.2' cy='15' r='.85'/><circle cx='13' cy='12.6' r='.7'/><circle cx='12' cy='10.4' r='.5'/>",
    naclSolution: "<path d='M5 7h12M6 7v11a3 3 0 0 0 3 3h4a3 3 0 0 0 3-3V7'/><path d='M6 13h10'/><path d='M10 17.5 18.5 2.5'/><rect x='3.2' y='2.2' width='2.6' height='2.6' rx='.4'/><rect x='7.4' y='3.2' width='1.9' height='1.9' rx='.3'/>",
    hclNaohNeutralization: "<path d='M10.6 2v8.6l1.4 1.9 1.4-1.9V2'/><path d='M9 7h6'/><circle cx='12' cy='14.6' r='.95' fill='black'/><path d='M6.5 16.8v2.7A1.5 1.5 0 0 0 8 21h8a1.5 1.5 0 0 0 1.5-1.5v-2.7'/>",
    kno3Cooling: "<path d='M3.5 5.5h11M4.5 5.5V18a3 3 0 0 0 3 3h3a3 3 0 0 0 3-3V5.5'/><path d='M4.5 11h9'/><path d='m7 17.3 1.1-1.3 1.1 1.3-1.1 1.3zm3.6.4.9-1.1.9 1.1-.9 1.1z'/><path d='M19 3.5v13m-2.6-2.6L19 16.5l2.6-2.6'/>",
    // ---------- 数学 ----------
    quadratic: "<path d='M4 3v18M2.5 15h19'/><path d='M7.5 4c2 10.5 4 14 6.5 14s4.5-3.5 6.5-14'/><circle cx='14' cy='18' r='1.1' fill='black'/>",
    linearSystem: "<path d='M4 3v17h17'/><path d='M6 17 20 5M6 7l14 9'/><circle cx='12.7' cy='11.3' r='1.3' fill='black'/>",
    pythagoras: "<path d='M9 13h6L9 8.5z'/><path d='M9 13v6h6v-6M9 8.5H4.5V13H9'/><path d='m9 8.5 4.5-6 6 4.5L15 13'/>",
    ellipseDefinition: "<ellipse cx='12' cy='12' rx='10' ry='6'/><path d='M5 12 12 6l7 6'/><circle cx='5' cy='12' r='1'/><circle cx='19' cy='12' r='1'/>",
    unitCircle: "<path d='M2 12h20M12 2v20'/><circle cx='12' cy='12' r='7.5'/><path d='m12 12 5.75-4.82'/><circle cx='17.75' cy='7.18' r='1.2' fill='black'/><path d='M15 12a3 3 0 0 0-.7-1.93'/>",
    tangent: "<path d='M4 6Q12 28 20 6'/><path d='M12.5 19.1 20.5 8.1'/><circle cx='16' cy='14.25' r='1.15' fill='black'/>",
    // ---------- 生物 ----------
    photosynthesis: "<path d='M3 21c0-7 4.3-11.3 11.5-11.5 0 7-4.3 11.5-11.5 11.5z'/><path d='m3 21 6.5-6.5'/><circle cx='18.2' cy='5.8' r='2.3'/><path d='M18.2 1.6v.6M22.4 5.8h-.6M21.2 2.8l-.45.45M15.2 2.8l.45.45M21.2 8.8l-.45-.45'/>",
    mendel: "<rect x='4.5' y='4.5' width='15' height='15' rx='1.2'/><path d='M12 4.5v15M4.5 12h15'/><circle cx='8.25' cy='8.25' r='1.6' fill='black'/><circle cx='15.75' cy='8.25' r='1.6' fill='black'/><circle cx='8.25' cy='15.75' r='1.6' fill='black'/><circle cx='15.75' cy='15.75' r='1.6'/>",
    microscope: "<path d='M4 21h15M16 21v-5a5 5 0 0 0-5-5'/><path d='M6 16h8'/><path d='M8.2 3.2h3.6l-.6 7.6H8.8z'/><path d='M10 10.8v2.6'/>",
    population: "<path d='M4 3v17h17'/><path d='M4 6.5h16' stroke-dasharray='2 2'/><path d='M5 18.5c4 0 5-1 7-5.5s3.5-6.2 8-6.5'/>",
    plantPlasmolysis: "<rect x='2' y='4' width='20' height='16' rx='5'/><ellipse cx='12' cy='12' rx='6' ry='4'/>",
    leafDisks: "<path d='M5 7v11.5A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V7'/><path d='M5 10h14'/><ellipse cx='9' cy='11.7' rx='1.8' ry='.8'/><ellipse cx='15' cy='13.8' rx='1.8' ry='.8'/><ellipse cx='11.5' cy='17.6' rx='1.8' ry='.8'/><path d='M8 2.5l1 2.4M12 2v2.6M16 2.5l-1 2.4'/>",
    cellPlant: "<rect x='3' y='4' width='18' height='16' rx='2.2'/><circle cx='8.5' cy='9.5' r='2.3'/><rect x='12' y='9.5' width='6' height='7.5' rx='2.6'/><ellipse cx='7.6' cy='16' rx='1.7' ry='.9'/><ellipse cx='15.4' cy='6.8' rx='1.7' ry='.9'/>",
    cellAnimal: "<path d='M12 3.5c4.5 0 8.5 3.2 8.5 8 0 5-3.6 9-8.8 9-4.6 0-8.2-3.4-8.2-8.3C3.5 7.1 7.1 3.5 12 3.5z'/><circle cx='10.6' cy='11.6' r='3'/><circle cx='10.6' cy='11.6' r='.95' fill='black'/><ellipse cx='16.3' cy='15.6' rx='1.9' ry='1' transform='rotate(-30 16.3 15.6)'/><circle cx='16.6' cy='8.4' r='.8' fill='black'/>",
    genetics: "<path d='M8 2.5c0 4.6 8 4.9 8 9.5s-8 4.9-8 9.5M16 2.5c0 4.6-8 4.9-8 9.5s8 4.9 8 9.5'/><path d='M9 5.2h6M10.2 8.3h3.6M10.2 15.7h3.6M9 18.8h6'/>"
  });

  // 与收藏卡片原有的学科图标相同（物理=原子、化学=锥形瓶、生物=叶片、数学=坐标系与曲线）
  const SUBJECT_ICONS = Object.freeze({
    物理: "<ellipse cx='12' cy='12' rx='9.5' ry='3.8'/><ellipse cx='12' cy='12' rx='9.5' ry='3.8' transform='rotate(60 12 12)'/><ellipse cx='12' cy='12' rx='9.5' ry='3.8' transform='rotate(120 12 12)'/><circle cx='12' cy='12' r='1.6' fill='black'/>",
    化学: "<path d='M9.5 3h5M10.5 3v6L5 18.5A1.7 1.7 0 0 0 6.5 21h11a1.7 1.7 0 0 0 1.5-2.5L13.5 9V3'/><path d='M7.6 15h8.8'/>",
    生物: "<path d='M5 19C5 10 10 5 20 4c0 10-5 15-13 15'/><path d='M5 19 13 11'/>",
    数学: "<path d='M4 3v17h17'/><path d='M6.5 17c3-9 5.5-11 7.5-6s4 3 6-4'/>"
  });

  const SUBJECT_INK = Object.freeze({ 物理: "#2f6fea", 化学: "#1fae8a", 生物: "#2fa866", 数学: "#6a55e0" });
  const masks = new Map();

  function resolve(key, subject) {
    if (key && ICONS[key]) return key;
    if (key && window.MasterLabGeneticsData?.byId?.[key]) return "genetics";
    return null;
  }

  function svg(inner) {
    return `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'>${inner}</svg>`;
  }

  // 返回可直接写入 CSS 自定义属性的 url(...)；同一图标只编码一次
  function maskUrl(key, subject) {
    const id = resolve(key, subject) || `subject:${subject}`;
    if (!masks.has(id)) {
      const inner = ICONS[id] || SUBJECT_ICONS[subject] || SUBJECT_ICONS.物理;
      masks.set(id, `url("data:image/svg+xml,${encodeURIComponent(svg(inner))}")`);
    }
    return masks.get(id);
  }

  // 给图标容器写入形状与学科色；容器本身的尺寸、底色和遮罩规则由样式表决定
  function apply(node, key, subject) {
    if (!node) return node;
    node.style.setProperty("--fav-icon", maskUrl(key, subject));
    node.style.setProperty("--fav-ink", SUBJECT_INK[subject] || SUBJECT_INK.物理);
    node.dataset.icon = resolve(key, subject) || "subject";
    return node;
  }

  window.MasterLabExperimentIcons = Object.freeze({
    keys: Object.freeze(Object.keys(ICONS)),
    has: key => Boolean(resolve(key)),
    maskUrl,
    apply,
    ink: subject => SUBJECT_INK[subject] || SUBJECT_INK.物理
  });
})();
