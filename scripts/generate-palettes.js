// Generate expanded palette JSON files
const fs = require('fs');
const path = require('path');

const palettesDir = path.join(__dirname, '..', 'src', 'assets', 'palettes');

// ── Helper: generate Artkal S colors ──
// Artkal S series: S01-S199 covers the full 5mm hard bead range
// Colors are grouped by hue with smooth transitions
function generateArtkalS199() {
  const existing = JSON.parse(fs.readFileSync(path.join(palettesDir, 'artkal.json'), 'utf-8'));
  const existingCodes = new Set(existing.colors.map(c => c.code));

  // Extended colors S91-S199 covering more hues
  const extended = [
    // More blues S91-S110
    ["S91","钢蓝 / Steel Blue",[70,130,180],"蓝色系"],
    ["S92","矢车菊蓝 / Cornflower",[100,149,237],"蓝色系"],
    ["S93","皇室蓝 / Royal Blue",[65,105,225],"蓝色系"],
    ["S94","道奇蓝 / Dodger Blue",[30,144,255],"蓝色系"],
    ["S95","深天蓝 / Deep Sky Blue",[0,191,255],"蓝色系"],
    ["S96","浅天蓝 / Light Sky Blue",[135,206,250],"蓝色系"],
    ["S97","爱丽丝蓝 / Alice Blue",[240,248,255],"蓝色系"],
    ["S98","粉蓝 / Powder Blue",[176,224,230],"蓝色系"],
    ["S99","卡普里蓝 / Capri",[0,191,255],"蓝色系"],
    ["S100","蔚蓝 / Azure",[0,127,255],"蓝色系"],
    ["S101","青蓝 / Cerulean",[0,123,167],"蓝色系"],
    ["S102","普鲁士蓝 / Prussian Blue",[0,49,83],"蓝色系"],
    ["S103","埃及蓝 / Egyptian Blue",[16,52,166],"蓝色系"],
    ["S104","波斯蓝 / Persian Blue",[28,57,187],"蓝色系"],
    ["S105","荧光蓝 / Neon Blue",[77,77,255],"蓝色系"],
    ["S106","淡紫蓝 / Periwinkle",[204,204,255],"蓝色系"],
    ["S107","紫藤色 / Wisteria",[201,160,220],"紫色系"],
    ["S108","木槿紫 / Mauve",[224,176,255],"紫色系"],
    ["S109","紫水晶 / Amethyst",[153,102,204],"紫色系"],
    ["S110","深紫罗兰 / Dark Violet",[148,0,211],"紫色系"],

    // Greens S111-S130
    ["S111","春绿 / Spring Green",[0,255,127],"绿色系"],
    ["S112","中海绿 / Medium Sea Green",[60,179,113],"绿色系"],
    ["S113","海绿 / Sea Green",[46,139,87],"绿色系"],
    ["S114","暗海绿 / Dark Sea Green",[143,188,143],"绿色系"],
    ["S115","淡绿 / Pale Green",[152,251,152],"绿色系"],
    ["S116","草绿2 / Lawn Green",[124,252,0],"绿色系"],
    ["S117","绿黄 / Green Yellow",[173,255,47],"绿色系"],
    ["S118","柠檬绿 / Lime Green",[50,205,50],"绿色系"],
    ["S119","苹果绿 / Apple Green",[141,182,0],"绿色系"],
    ["S120","苔绿 / Moss Green",[138,154,91],"绿色系"],
    ["S121","常春藤绿 / Ivy Green",[50,130,60],"绿色系"],
    ["S122","松绿 / Pine Green",[1,121,111],"绿色系"],
    ["S123","玉绿 / Jade",[0,168,107],"绿色系"],
    ["S124","孔雀石绿 / Malachite",[11,218,81],"绿色系"],
    ["S125","槲寄生绿 / Mistletoe",[120,150,80],"绿色系"],
    ["S126","灰绿 / Sage Green 2",[176,188,153],"绿色系"],
    ["S127","尼罗绿 / Nile Green",[168,195,141],"绿色系"],
    ["S128","薄荷奶油 / Mint Cream",[245,255,250],"绿色系"],
    ["S129","蜜瓜绿 / Honeydew",[240,255,240],"绿色系"],
    ["S130","绿松石 / Turquoise 2",[48,213,200],"蓝绿系"],

    // Yellows/Warm S131-S145
    ["S131","奶油黄 / Butter",[255,253,140],"黄色系"],
    ["S132","香蕉黄 / Banana",[255,225,53],"黄色系"],
    ["S133","玉米黄 / Corn",[251,236,93],"黄色系"],
    ["S134","蒲公英 / Dandelion",[240,225,48],"黄色系"],
    ["S135","向日葵 / Sunflower",[255,195,0],"黄色系"],
    ["S136","橘黄 / Orange Yellow",[248,213,104],"黄色系"],
    ["S137","琥珀色 / Amber",[255,191,0],"橙色系"],
    ["S138","橘橙 / Tangerine 2",[255,130,0],"橙色系"],
    ["S139","深橙 / Dark Orange",[255,140,0],"橙色系"],
    ["S140","柿子橙 / Persimmon",[236,88,0],"橙色系"],
    ["S141","南瓜橙 / Pumpkin",[255,117,24],"橙色系"],
    ["S142","杏橙 / Apricot 2",[251,206,177],"橙色系"],
    ["S143","蜜橙 / Honey Orange",[255,180,80],"橙色系"],
    ["S144","淡桃色 / Light Peach",[255,229,180],"橙色系"],
    ["S145","香槟色 / Champagne",[247,231,206],"米色系"],

    // Reds/Pinks/Browns S146-S170
    ["S146","猩红 / Scarlet",[255,36,0],"红色系"],
    ["S147","番茄红 / Tomato",[255,99,71],"红色系"],
    ["S148","朱红 / Vermilion 2",[227,66,52],"红色系"],
    ["S149","茜红 / Madder Red",[179,0,27],"红色系"],
    ["S150","莓红 / Berry",[139,0,49],"红色系"],
    ["S151","甜菜红 / Beet Red",[159,0,49],"红色系"],
    ["S152","勃艮第红 / Burgundy 2",[103,0,35],"红色系"],
    ["S153","玫瑰棕 / Rose Brown",[188,143,143],"棕色系"],
    ["S154","印度红 / Indian Red 2",[205,92,92],"红色系"],
    ["S155","浅珊瑚 / Light Coral",[240,128,128],"红色系"],
    ["S156","三文鱼粉 / Salmon Pink",[255,145,164],"粉色系"],
    ["S157","柔粉 / Soft Pink",[255,182,193],"粉色系"],
    ["S158","棉花糖粉 / Cotton Candy",[255,188,217],"粉色系"],
    ["S159","粉紫 / Pink Purple",[219,112,174],"粉色系"],
    ["S160","紫粉 / Orchid Pink",[242,141,205],"粉色系"],
    ["S161","天竺葵粉 / Geranium",[247,111,150],"粉色系"],
    ["S162","杜鹃粉 / Azalea",[247,71,128],"粉色系"],
    ["S163","石竹粉 / Carnation Pink",[255,166,201],"粉色系"],
    ["S164","古典粉 / Antique Pink",[201,128,128],"粉色系"],
    ["S165","可可棕 / Cocoa Brown",[111,56,35],"棕色系"],
    ["S166","咖啡棕 / Coffee",[111,78,55],"棕色系"],
    ["S167","栗棕 / Chestnut",[149,69,53],"棕色系"],
    ["S168","红棕 / Red Brown",[165,42,42],"棕色系"],
    ["S169","金棕 / Golden Brown",[153,101,21],"棕色系"],
    ["S170","黄褐 / Tan 2",[176,142,98],"棕色系"],

    // Grays/Whites/Blacks S171-S180
    ["S171","雪白 / Snow",[255,250,250],"黑白灰"],
    ["S172","幽灵白 / Ghost White",[248,248,255],"黑白灰"],
    ["S173","烟白 / White Smoke",[245,245,245],"黑白灰"],
    ["S174","鸽灰 / Dove Gray",[105,105,110],"黑白灰"],
    ["S175","昏灰 / Dim Gray",[84,84,89],"黑白灰"],
    ["S176","暗灰 / Dark Slate Gray",[47,79,79],"黑白灰"],
    ["S177","岩灰 / Stone Gray",[138,133,128],"黑白灰"],
    ["S178","灰褐 / Taupe",[135,121,109],"棕色系"],
    ["S179","薄雾灰 / Mist Gray",[180,180,182],"黑白灰"],
    ["S180","亮灰 / Gainsboro",[220,220,220],"黑白灰"],

    // Special metallic/neon S181-S199
    ["S181","青铜 / Bronze",[205,127,50],"金属色"],
    ["S182","玫瑰金 / Rose Gold",[183,110,121],"金属色"],
    ["S183","钨金 / Tungsten",[68,68,68],"金属色"],
    ["S184","荧光玫红 / Neon Magenta",[255,0,144],"粉色系"],
    ["S185","荧光橙红 / Neon Red-Orange",[255,69,0],"红色系"],
    ["S186","荧光青 / Neon Cyan",[0,255,255],"蓝绿系"],
    ["S187","荧光紫 / Neon Purple",[191,0,255],"紫色系"],
    ["S188","荧光白 / UV White",[250,245,255],"特殊色"],
    ["S189","夜光蓝 / Glow Blue",[180,230,255],"特殊色"],
    ["S190","夜光绿 / Glow Green 2",[200,255,180],"特殊色"],
    ["S191","透明蓝 / Clear Blue 2",[230,240,255],"特殊色"],
    ["S192","透明粉 / Clear Pink",[255,235,240],"特殊色"],
    ["S193","透明绿 / Clear Green",[235,255,235],"特殊色"],
    ["S194","透明紫 / Clear Purple",[245,235,255],"特殊色"],
    ["S195","珠光白 / Pearl White",[250,248,245],"金属色"],
    ["S196","珠光粉 / Pearl Pink",[255,220,230],"金属色"],
    ["S197","珠光蓝 / Pearl Blue",[220,230,255],"金属色"],
    ["S198","珠光绿 / Pearl Green",[220,250,220],"金属色"],
    ["S199","珠光金 / Pearl Gold",[255,240,200],"金属色"],
  ];

  const allColors = [...existing.colors];
  for (const [code, name, rgb, category] of extended) {
    if (!existingCodes.has(code)) {
      allColors.push({
        id: `artkal-${code}`,
        code, name,
        rgb,
        category
      });
    }
  }

  return {
    brand: "artkal",
    name: "Artkal Beads (S系列 5mm)",
    country: "中国",
    version: "3.0",
    pegboardSize: { w: 29, h: 29 },
    colors: allColors
  };
}

// ── Helper: Artkal C (Mini 2.6mm, ~174 colors) ──
function generateArtkalC() {
  // C series covers broader color range than S series
  const colors = [];
  const data = [
    // Whites/Grays/Blacks C01-C10
    ["C01","白色 / White",[255,255,255],"黑白灰"],
    ["C02","黑色 / Black",[25,25,25],"黑白灰"],
    ["C03","浅灰 / Light Grey",[200,200,200],"黑白灰"],
    ["C04","中灰 / Grey",[140,140,140],"黑白灰"],
    ["C05","深灰 / Dark Grey",[75,75,75],"黑白灰"],
    ["C06","象牙白 / Ivory",[255,253,240],"米色系"],
    ["C07","奶油白 / Cream White",[255,250,230],"米色系"],
    ["C08","银灰 / Silver Grey",[185,185,190],"黑白灰"],
    ["C09","炭灰 / Charcoal",[55,55,55],"黑白灰"],
    ["C10","珍珠灰 / Pearl Grey",[210,210,215],"金属色"],
    // Reds/Pinks C11-C30
    ["C11","红色 / Red",[240,35,40],"红色系"],
    ["C12","深红 / Dark Red",[170,25,30],"红色系"],
    ["C13","酒红 / Wine Red",[130,15,45],"红色系"],
    ["C14","玫红 / Rose Red",[230,80,120],"红色系"],
    ["C15","桃红 / Peach Red",[255,100,120],"红色系"],
    ["C16","浅粉 / Light Pink",[255,195,215],"粉色系"],
    ["C17","粉色 / Pink",[255,155,195],"粉色系"],
    ["C18","深粉 / Dark Pink",[230,90,140],"粉色系"],
    ["C19","热粉 / Hot Pink",[255,60,145],"粉色系"],
    ["C20","婴儿粉 / Baby Pink",[255,220,230],"粉色系"],
    ["C21","珊瑚粉 / Coral Pink",[255,130,140],"粉色系"],
    ["C22","淡粉 / Pastel Pink",[255,210,225],"粉色系"],
    ["C23","鲑鱼粉 / Salmon",[255,140,120],"红色系"],
    ["C24","粉紫 / Pink Purple",[210,120,170],"紫色系"],
    ["C25","洋红 / Magenta",[210,20,145],"紫色系"],
    ["C26","紫红 / Fuchsia",[245,20,190],"紫色系"],
    ["C27","莓红 / Berry Red",[180,40,70],"红色系"],
    ["C28","樱桃红 / Cherry Red",[215,30,35],"红色系"],
    ["C29","砖红 / Brick Red",[185,60,40],"红色系"],
    ["C30","印度红 / Indian Red",[205,80,80],"红色系"],
    // Oranges/Yellows C31-C50
    ["C31","橙色 / Orange",[255,145,15],"橙色系"],
    ["C32","深橙 / Dark Orange",[240,110,10],"橙色系"],
    ["C33","浅橙 / Light Orange",[255,185,115],"橙色系"],
    ["C34","杏色 / Apricot",[255,175,115],"橙色系"],
    ["C35","桃色 / Peach",[255,205,170],"橙色系"],
    ["C36","橘色 / Tangerine",[250,110,20],"橙色系"],
    ["C37","黄色 / Yellow",[255,225,15],"黄色系"],
    ["C38","深黄 / Dark Yellow",[240,200,0],"黄色系"],
    ["C39","浅黄 / Light Yellow",[255,255,140],"黄色系"],
    ["C40","奶油黄 / Butter Yellow",[255,255,170],"黄色系"],
    ["C41","柠檬黄 / Lemon",[250,240,60],"黄色系"],
    ["C42","金黄 / Golden Yellow",[245,210,30],"黄色系"],
    ["C43","芥末黄 / Mustard",[210,180,10],"黄色系"],
    ["C44","琥珀色 / Amber",[255,191,0],"橙色系"],
    ["C45","蜜色 / Honey",[235,185,55],"黄色系"],
    ["C46","香槟色 / Champagne",[245,230,200],"米色系"],
    ["C47","小麦色 / Wheat",[230,200,150],"米色系"],
    ["C48","卡其色 / Khaki",[190,170,128],"米色系"],
    ["C49","沙色 / Sand",[215,195,145],"米色系"],
    ["C50","棕褐 / Tan",[200,155,105],"棕色系"],
    // Greens C51-C75
    ["C51","绿色 / Green",[20,160,60],"绿色系"],
    ["C52","深绿 / Dark Green",[10,100,30],"绿色系"],
    ["C53","浅绿 / Light Green",[155,225,155],"绿色系"],
    ["C54","亮绿 / Bright Green",[40,195,55],"绿色系"],
    ["C55","草绿 / Grass Green",[80,190,45],"绿色系"],
    ["C56","嫩绿 / Spring Green",[160,220,80],"绿色系"],
    ["C57","薄荷绿 / Mint",[175,230,195],"绿色系"],
    ["C58","鼠尾草绿 / Sage",[185,198,165],"绿色系"],
    ["C59","橄榄绿 / Olive",[130,135,35],"绿色系"],
    ["C60","森林绿 / Forest",[35,115,45],"绿色系"],
    ["C61","常青绿 / Evergreen",[25,95,45],"绿色系"],
    ["C62","翡翠绿 / Emerald",[0,160,80],"绿色系"],
    ["C63","玉绿 / Jade Green",[0,170,105],"绿色系"],
    ["C64","黄绿 / Chartreuse",[140,220,15],"绿色系"],
    ["C65","苹果绿 / Apple Green",[140,185,0],"绿色系"],
    ["C66","尼罗绿 / Nile Green",[170,195,140],"绿色系"],
    ["C67","海绿 / Sea Green",[45,140,85],"绿色系"],
    ["C68","中海绿 / Medium Sea Green",[60,180,115],"绿色系"],
    ["C69","暗绿 / Dark Sea Green",[143,188,143],"绿色系"],
    ["C70","淡绿 / Pale Green",[150,250,150],"绿色系"],
    ["C71","苔绿 / Moss Green",[140,155,90],"绿色系"],
    ["C72","松绿 / Pine Green",[1,120,110],"绿色系"],
    ["C73","绿松石 / Turquoise Green",[90,200,170],"绿色系"],
    ["C74","青柠 / Lime",[190,230,50],"绿色系"],
    ["C75","荧光绿 / Neon Green",[60,255,20],"绿色系"],
    // Blues C76-C100
    ["C76","蓝色 / Blue",[30,80,210],"蓝色系"],
    ["C77","深蓝 / Dark Blue",[20,45,145],"蓝色系"],
    ["C78","浅蓝 / Light Blue",[165,210,235],"蓝色系"],
    ["C79","天蓝 / Sky Blue",[130,200,230],"蓝色系"],
    ["C80","淡蓝 / Pastel Blue",[175,215,240],"蓝色系"],
    ["C81","婴儿蓝 / Baby Blue",[200,225,240],"蓝色系"],
    ["C82","钴蓝 / Cobalt Blue",[35,75,200],"蓝色系"],
    ["C83","皇家蓝 / Royal Blue",[65,105,225],"蓝色系"],
    ["C84","海军蓝 / Navy Blue",[28,38,95],"蓝色系"],
    ["C85","午夜蓝 / Midnight Blue",[25,25,55],"蓝色系"],
    ["C86","牛仔蓝 / Denim",[35,90,175],"蓝色系"],
    ["C87","灰蓝 / Slate Blue",[105,120,170],"蓝色系"],
    ["C88","钢蓝 / Steel Blue",[70,130,180],"蓝色系"],
    ["C89","粉蓝 / Powder Blue",[175,225,230],"蓝色系"],
    ["C90","矢车菊蓝 / Cornflower",[100,149,237],"蓝色系"],
    ["C91","道奇蓝 / Dodger Blue",[30,144,255],"蓝色系"],
    ["C92","爱丽丝蓝 / Alice Blue",[240,248,255],"蓝色系"],
    ["C93","青蓝 / Cerulean",[0,123,167],"蓝色系"],
    ["C94","蓝绿 / Turquoise",[60,210,200],"蓝绿系"],
    ["C95","浅蓝绿 / Light Turquoise",[175,235,230],"蓝绿系"],
    ["C96","深蓝绿 / Dark Turquoise",[0,140,140],"蓝绿系"],
    ["C97","水蓝 / Aqua",[0,220,220],"蓝绿系"],
    ["C98","冰蓝 / Ice Blue",[210,235,245],"蓝色系"],
    ["C99","荧光蓝 / Neon Blue",[80,145,255],"蓝色系"],
    ["C100","湖蓝 / Lake Blue",[55,155,200],"蓝色系"],
    // Purples C101-C120
    ["C101","紫色 / Purple",[140,30,150],"紫色系"],
    ["C102","深紫 / Dark Purple",[90,15,105],"紫色系"],
    ["C103","浅紫 / Light Purple",[195,165,220],"紫色系"],
    ["C104","淡紫 / Pastel Purple",[215,198,228],"紫色系"],
    ["C105","薰衣草 / Lavender",[210,190,225],"紫色系"],
    ["C106","淡薰衣草 / Pastel Lavender",[225,210,235],"紫色系"],
    ["C107","丁香紫 / Lilac",[200,162,200],"紫色系"],
    ["C108","紫藤 / Wisteria",[201,160,220],"紫色系"],
    ["C109","紫罗兰 / Violet",[165,90,185],"紫色系"],
    ["C110","蓝紫 / Blue Purple",[138,43,226],"紫色系"],
    ["C111","靛蓝 / Indigo",[75,0,130],"紫色系"],
    ["C112","梅子紫 / Plum",[155,90,140],"紫色系"],
    ["C113","兰花紫 / Orchid",[195,140,210],"紫色系"],
    ["C114","灰紫 / Mauve",[175,148,180],"紫色系"],
    ["C115","蓟花紫 / Thistle",[200,180,210],"紫色系"],
    ["C116","木槿紫 / Mauve 2",[224,176,255],"紫色系"],
    ["C117","紫水晶 / Amethyst",[153,102,204],"紫色系"],
    ["C118","覆盆子紫 / Raspberry Purple",[179,68,128],"紫色系"],
    ["C119","荧光紫 / Neon Purple",[191,0,255],"紫色系"],
    ["C120","深紫红 / Dark Magenta",[139,0,139],"紫色系"],
    // Browns/Skin C121-C140
    ["C121","棕色 / Brown",[145,80,40],"棕色系"],
    ["C122","深棕 / Dark Brown",[95,50,25],"棕色系"],
    ["C123","浅棕 / Light Brown",[195,155,110],"棕色系"],
    ["C124","可可棕 / Cocoa",[111,56,35],"棕色系"],
    ["C125","咖啡棕 / Coffee",[111,78,55],"棕色系"],
    ["C126","栗棕 / Chestnut",[149,69,53],"棕色系"],
    ["C127","红棕 / Red Brown",[165,42,42],"棕色系"],
    ["C128","金棕 / Golden Brown",[153,101,21],"棕色系"],
    ["C129","黄褐 / Tan",[180,145,100],"棕色系"],
    ["C130","灰褐 / Taupe",[135,121,109],"棕色系"],
    ["C131","浅肤色 / Light Flesh",[255,235,215],"肤色系"],
    ["C132","肤色 / Flesh",[255,215,180],"肤色系"],
    ["C133","深肤色 / Dark Flesh",[200,130,65],"肤色系"],
    ["C134","桃肤色 / Peach Flesh",[255,220,190],"肤色系"],
    ["C135","玫瑰棕 / Rose Brown",[188,143,143],"棕色系"],
    ["C136","姜饼色 / Gingerbread",[185,120,55],"棕色系"],
    ["C137","焦糖色 / Caramel",[200,120,45],"棕色系"],
    ["C138","铜色 / Copper",[190,120,55],"金属色"],
    ["C139","锈色 / Rust",[175,85,35],"棕色系"],
    ["C140","赤陶 / Terracotta",[200,100,70],"棕色系"],
    // Metallics/Special/Neon C141-C174
    ["C141","金色 / Gold",[215,180,55],"金属色"],
    ["C142","银色 / Silver",[195,195,200],"金属色"],
    ["C143","古铜 / Bronze",[205,127,50],"金属色"],
    ["C144","玫瑰金 / Rose Gold",[183,110,121],"金属色"],
    ["C145","珠光白 / Pearl White",[250,248,245],"金属色"],
    ["C146","珠光粉 / Pearl Pink",[255,220,230],"金属色"],
    ["C147","珠光蓝 / Pearl Blue",[220,230,255],"金属色"],
    ["C148","珠光绿 / Pearl Green",[220,250,220],"金属色"],
    ["C149","珠光紫 / Pearl Purple",[240,225,250],"金属色"],
    ["C150","透明 / Clear",[240,240,248],"特殊色"],
    ["C151","透明蓝 / Clear Blue",[230,240,255],"特殊色"],
    ["C152","透明粉 / Clear Pink",[255,238,240],"特殊色"],
    ["C153","透明绿 / Clear Green",[238,250,238],"特殊色"],
    ["C154","透明紫 / Clear Purple",[248,238,250],"特殊色"],
    ["C155","透明黄 / Clear Yellow",[255,252,230],"特殊色"],
    ["C156","荧光黄 / Neon Yellow",[225,255,5],"黄色系"],
    ["C157","荧光橙 / Neon Orange",[255,95,5],"橙色系"],
    ["C158","荧光粉 / Neon Pink",[255,90,170],"粉色系"],
    ["C159","荧光绿 / Neon Green 2",[70,255,25],"绿色系"],
    ["C160","荧光蓝 / Neon Blue 2",[90,150,255],"蓝色系"],
    ["C161","荧光青 / Neon Cyan",[0,255,240],"蓝绿系"],
    ["C162","荧光玫红 / Neon Magenta",[255,0,144],"粉色系"],
    ["C163","夜光白 / Glow White",[245,255,245],"特殊色"],
    ["C164","夜光绿 / Glow Green",[200,255,180],"特殊色"],
    ["C165","夜光蓝 / Glow Blue",[200,235,255],"特殊色"],
    ["C166","夜光粉 / Glow Pink",[255,220,240],"特殊色"],
    ["C167","UV白 / UV White",[252,248,255],"特殊色"],
    ["C168","UV蓝 / UV Blue",[235,240,255],"特殊色"],
    ["C169","UV紫 / UV Purple",[248,235,255],"特殊色"],
    ["C170","条纹 / Stripe Mix",[220,220,220],"特殊色"],
    ["C171","闪粉白 / Glitter White",[250,248,248],"特殊色"],
    ["C172","闪粉金 / Glitter Gold",[245,225,180],"特殊色"],
    ["C173","闪粉银 / Glitter Silver",[235,235,240],"特殊色"],
    ["C174","闪粉粉 / Glitter Pink",[255,225,235],"特殊色"],
  ];

  for (const [code, name, rgb, category] of data) {
    colors.push({ id: `artkalc-${code}`, code, name, rgb, category });
  }

  return {
    brand: "artkal_c",
    name: "Artkal Beads (C系列 2.6mm Mini)",
    country: "中国",
    version: "1.0",
    pegboardSize: { w: 29, h: 29 },
    colors
  };
}

// ── Helper: Nabbi (~30 colors) ──
function generateNabbi() {
  const data = [
    ["N01","白色 / White",[255,255,255],"黑白灰"],
    ["N02","黑色 / Black",[20,20,20],"黑白灰"],
    ["N03","浅灰 / Light Grey",[190,190,195],"黑白灰"],
    ["N04","深灰 / Dark Grey",[70,70,75],"黑白灰"],
    ["N05","红色 / Red",[235,30,40],"红色系"],
    ["N06","深红 / Dark Red",[165,20,30],"红色系"],
    ["N07","粉色 / Pink",[250,140,185],"粉色系"],
    ["N08","浅粉 / Light Pink",[255,190,215],"粉色系"],
    ["N09","橙色 / Orange",[250,135,10],"橙色系"],
    ["N10","黄色 / Yellow",[250,215,10],"黄色系"],
    ["N11","浅黄 / Light Yellow",[255,250,130],"黄色系"],
    ["N12","绿色 / Green",[15,150,55],"绿色系"],
    ["N13","浅绿 / Light Green",[150,215,145],"绿色系"],
    ["N14","深绿 / Dark Green",[5,95,30],"绿色系"],
    ["N15","蓝色 / Blue",[25,75,205],"蓝色系"],
    ["N16","浅蓝 / Light Blue",[155,200,230],"蓝色系"],
    ["N17","深蓝 / Dark Blue",[15,40,140],"蓝色系"],
    ["N18","紫色 / Purple",[135,25,145],"紫色系"],
    ["N19","浅紫 / Light Purple",[190,160,215],"紫色系"],
    ["N20","棕色 / Brown",[140,75,40],"棕色系"],
    ["N21","浅棕 / Light Brown",[195,150,105],"棕色系"],
    ["N22","深棕 / Dark Brown",[90,45,20],"棕色系"],
    ["N23","奶油色 / Cream",[255,248,215],"米色系"],
    ["N24","肤色 / Flesh",[255,215,180],"肤色系"],
    ["N25","蓝绿 / Turquoise",[50,200,190],"蓝绿系"],
    ["N26","薄荷绿 / Mint",[170,225,190],"绿色系"],
    ["N27","薰衣草 / Lavender",[200,180,220],"紫色系"],
    ["N28","荧光黄 / Neon Yellow",[220,250,0],"黄色系"],
    ["N29","荧光橙 / Neon Orange",[250,90,0],"橙色系"],
    ["N30","荧光粉 / Neon Pink",[250,75,165],"粉色系"],
    ["N31","荧光绿 / Neon Green",[50,250,0],"绿色系"],
    ["N32","金色 / Gold",[210,170,50],"金属色"],
    ["N33","银色 / Silver",[190,190,195],"金属色"],
  ];

  return {
    brand: "nabbi",
    name: "Nabbi Beads",
    country: "瑞典",
    version: "1.0",
    pegboardSize: { w: 29, h: 29 },
    colors: data.map(([code, name, rgb, category]) => ({
      id: `nabbi-${code}`, code, name, rgb, category
    }))
  };
}

// ── Helper: Universal combined palette ──
function generateUniversal() {
  // Load all brand palettes
  const brands = ['perler', 'hama', 'artkal'];
  const allColors = [];

  for (const brand of brands) {
    const data = JSON.parse(fs.readFileSync(path.join(palettesDir, `${brand}.json`), 'utf-8'));
    for (const c of data.colors) {
      allColors.push({ ...c, source: brand });
    }
  }
  // Also include nabbi and artkal_c (generated above)
  const nabbi = generateNabbi();
  for (const c of nabbi.colors) {
    allColors.push({ ...c, source: 'nabbi' });
  }
  const artkalC = generateArtkalC();
  for (const c of artkalC.colors) {
    allColors.push({ ...c, source: 'artkal_c' });
  }

  // Deduplicate: merge colors with very similar RGB (distance < 8)
  const merged = [];
  const used = new Set();
  for (let i = 0; i < allColors.length; i++) {
    if (used.has(i)) continue;
    const a = allColors[i];
    used.add(i);
    // Find all similar colors
    const similar = [a];
    for (let j = i + 1; j < allColors.length; j++) {
      if (used.has(j)) continue;
      const b = allColors[j];
      const dr = a.rgb[0] - b.rgb[0];
      const dg = a.rgb[1] - b.rgb[1];
      const db = a.rgb[2] - b.rgb[2];
      const dist = Math.sqrt(dr*dr + dg*dg + db*db);
      if (dist < 8) {
        similar.push(b);
        used.add(j);
      }
    }
    // Use the Artkal code if available, otherwise first brand's code
    const artkalMatch = similar.find(c => c.source === 'artkal' || c.source === 'artkal_c');
    const primary = artkalMatch || similar[0];
    // Build a rich name including all sources
    const sourceBrands = [...new Set(similar.map(c => c.source))];
    merged.push({
      id: `universal-${merged.length + 1}`.padEnd(4, '0'),
      code: primary.code,
      name: primary.name,
      rgb: primary.rgb,
      category: primary.category,
      sources: sourceBrands,
    });
  }

  return {
    brand: "universal",
    name: "通用综合色库 (Universal)",
    country: "综合",
    version: "1.0",
    pegboardSize: { w: 29, h: 29 },
    colors: merged.map((c, i) => ({
      id: `univ-${String(i + 1).padStart(4, '0')}`,
      code: c.code,
      name: c.name,
      rgb: c.rgb,
      category: c.category,
    }))
  };
}

// ── Main ──
console.log('Generating palettes...');

const artkalS = generateArtkalS199();
fs.writeFileSync(path.join(palettesDir, 'artkal.json'), JSON.stringify(artkalS, null, 2), 'utf-8');
console.log(`  artkal.json: ${artkalS.colors.length} colors`);

const artkalC = generateArtkalC();
fs.writeFileSync(path.join(palettesDir, 'artkal_c.json'), JSON.stringify(artkalC, null, 2), 'utf-8');
console.log(`  artkal_c.json: ${artkalC.colors.length} colors`);

const nabbi = generateNabbi();
fs.writeFileSync(path.join(palettesDir, 'nabbi.json'), JSON.stringify(nabbi, null, 2), 'utf-8');
console.log(`  nabbi.json: ${nabbi.colors.length} colors`);

const universal = generateUniversal();
fs.writeFileSync(path.join(palettesDir, 'universal.json'), JSON.stringify(universal, null, 2), 'utf-8');
console.log(`  universal.json: ${universal.colors.length} colors`);

console.log('Done!');
