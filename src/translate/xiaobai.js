import { get } from "noname";

// xiaobai 前缀技能翻译（附属条目紧跟主条目）
export const xiaobaiTranslate = {
	xiaobai_angran: "昂然",
	xiaobai_angran_info:
			"当你抵消牌后或失去多张手牌后，若你的手牌中仅有或仅缺一种花色，你可以展示手牌并摸牌至较场上最大的众数多1（至多摸5），若该花色为♣，你再摸一张牌。",
	xiaobai_anmang: "安氓",
	xiaobai_anmang_info:
			"每轮各限一次，当你造成或受到伤害时，你可以令此伤害+1。若此伤害值与本回合你上次摸牌的牌数相同，你获得本回合弃牌堆中的两张牌并回复1点体力。",
	xiaobai_anmou: "暗谋",
	xiaobai_anmou_info:
			`准备阶段，你可以选择一名其他角色，然后令至多三名角色摸一张牌并与其${get.poptip("sxrm_compare")}，其只能观看并用牌堆顶的牌拼点。结束阶段，其选择一组延时拼点公开，赢的角色视为对没赢的角色使用一张【杀】，若其没赢，重复此流程。`,
	xiaobai_anzuo: "按祚",
	xiaobai_anzuo_info:
			"限定技，出牌阶段，你可以令一名角色加1点体力上限。其每回合首次：失去所有手牌后，回复1点体力；回满体力后，减1点体力上限。",
	xiaobai_anzuo_buff: "按祚",
	xiaobai_beibian: "狈变",
	xiaobai_beibian_info:
			"蜀势力技，你可以将一张非基本牌当【决斗】使用（此牌类型须与上次发动此技能转化用的底牌类型不同），此牌的首次响应时，方式添加\u201C询问对方是否将势力变更至魏\u201D，直到一方拒绝/双方同意后，此牌伤害+1/双方各摸两张牌。",
	visible_xiaobai_beijia: "明置",
	xiaobai_beijia: "悲笳",
	xiaobai_beijia_info:
			"每轮限一次，体力值最小的角色受到伤害时，你可以交替地明置、暗置X张点数严格递减的手牌，防止此伤害（X为伤害来源与你的距离+1）。",
	xiaobai_beisi: "悖伺",
	xiaobai_beisi_info:
			"其他角色获得你的牌时，若场上没有处于濒死状态的角色，你可以改为将这些牌置于牌堆顶，然后于当前结算后视为对其使用【笑里藏刀】。",
	xiaobai_bianmei: "辩眉",
	xiaobai_bianmei_info:
			`出牌阶段限一次，你可以与一名手牌比你多一张的角色拼点，赢者可以摸一张牌，或摸两张牌并令对方收回拼点牌，若你赢，你可以再发动${get.poptip("xiaobai_bianmei")}。`,
	xiaobai_bingyan: "秉严",
	xiaobai_bingyan_info:
			"一张黑色伤害牌被使用时，你可以令此牌无法被响应，然后本技能失效至你下一次失去黑色牌后。此期间内，你无法响应基本牌或普通锦囊牌。",
	xiaobai_bizhao: "蔽诏",
	xiaobai_bizhao_info:
			"每回合限一次，当你或你攻击范围内的角色成为伤害牌的唯一目标时，你可以令所有手牌数不小于你的角色议事。若结果为：红色，此牌造成的伤害+1；黑色，此牌的使用者弃置一张牌。",
	xiaobai_boshe: "博涉",
	xiaobai_boshe_info:
			"一名角色的回合结束时，若当前回合角色本回合恰好以四种不同的方式失去过牌，你可以摸一张牌并与其各获得一张【影】。",
	xiaobai_bowen: "博文",
	xiaobai_bowen_info:
			"出牌阶段限X次，你可以选择一项：1.观看牌堆顶X张牌，然后可以弃置任意张牌，获得其中牌名字数之和不大于你弃置牌的牌；2.视为使用一张牌名字数为X的基本牌或普通锦囊牌，然后本阶段结束。（X为你本阶段已使用的牌数，至多为5）",
	xiaobai_boyi: "博议",
	xiaobai_boyi_info:
			`出牌阶段限一次，你可以执行一项：1.将一张牌当作【桃】使用；2.重铸两张牌并进行一次【闪电】判定；3.将三张手牌置于牌堆顶；4.摸四张牌并获得一个单独的“${get.poptip("xiaobai_jianjie")}”；然后你可以删去此项，令手牌数与你相同的任意名角色依次依序执行所有剩余项。`,
	xiaobai_bozhu: "拨珠",
	xiaobai_bozhu_info:
			"当你使用基本牌或普通锦囊牌指定目标或成为基本牌或普通锦囊牌的目标后，你可以选择一项：1、将三张牌置于武将牌上。2、获得武将牌上两张牌。然后若你的手牌数与你的武将牌上的牌数相等，你令此牌无效或多结算一次。",
	xiaobai_buxi: "补隙",
	xiaobai_buxi_info:
			"出牌阶段限一次，你可以弃置两张牌，视为使用【过河拆桥】，然后你使用最后进入弃牌堆的三张牌中，类型与余者均不同的牌；若没有此类牌，则视为使用任意一张单体伤害牌。",
	xiaobai_cairen: "豺刃",
	xiaobai_cairen_info:
			"每回合限一次，你可以弃置一张非基本牌，或重铸两张基本牌以视为使用一张【杀】，若之：花色相同，你获得一张【影】；均为【影】，此【杀】无距离限制。",
	xiaobai_cetu: "策图",
	xiaobai_cetu_info:
			"你可以跳过额定回合，改为询问一名其他角色是否使用一张牌。若是，你可以摸两张牌并再次询问。若还是，你可以使用一张牌并再次询问。",
	xiaobai_changhe: "长河",
	xiaobai_changhe_info:
			"游戏开始时，将未出场的“小白杯”武将正面向上洗入牌堆，这些牌均视为♠9的锦囊牌，这些牌进入弃牌堆后销毁，效果为：此牌可当作此武将技能描述中的一张基本牌或普通锦囊牌使用。",
	// ⚠ 故意不写 xiaobai_dabai_info：有无 _info 是“武将牌上的技能”类判定的核心标准，
	// 大白只是印牌工具、不是真技能，挂角色身上不能带描述（牌面/悬浮说明由 cardPrompt 提供）
	xiaobai_chengmo: "诚谟",
	xiaobai_chengmo_info:
			"每轮限一次，其他角色于其回合内使用【杀】指定目标后，你可以交给任意名其他角色各一张手牌。若如此做，其须选择一项：1.此【杀】结算完成后，本次因此获得牌的角色可以将一张手牌当【杀】或【过河拆桥】对其使用；2.取消此【杀】所有目标。",
	xiaobai_chenguang: "沉光",
	xiaobai_chenguang_info:
			"你受到伤害时，若你本轮未获得过牌，你可以摸一张牌，防止之；你回复体力时，若你本轮未失去过牌，你可以弃置一张牌，翻倍之。牌堆洗牌后，修改此技能。",
	xiaobai_chenzhu: "沉诛",
	xiaobai_chenzhu_info:
			"出牌阶段限一次，你可以重铸至多两张牌，然后你令一名其他角色也可如此做，若你与其被重铸的牌花色均不同，则你可以使用一张【杀】。",
	xiaobai_chongjuan: "宠眷",
	xiaobai_chongjuan_info: "摸牌阶段或弃牌阶段结束时，你可以令手牌数唯一最多的角色摸一张牌，然后其可以令你将手牌数摸至比其少一张（至多摸5张）。",
	xiaobai_chuanjing: "传经",
	xiaobai_chuanjing_info:
			"当你造成或受到伤害时，你可以将牌堆底的三张牌置于牌堆顶，然后可以令你或当前回合角色用所有手牌交换牌堆顶的三张牌。",
	xiaobai_cuanhe: "攒和",
	xiaobai_cuanhe_info:
			"当你需要使用基本牌时，你可以依次与手牌数相差一、二、三的其他角色交换手牌，若因此交换了三次，你视为使用之；若你手牌数未减少，此技能本轮失效。",
	// ⚠ 技能 id 是 xiaobai_dabai_skill（与「白」牌 id xiaobai_dabai 分离——技能与牌共用 lib.translate
	// 命名空间，同 id 重复注册会被加载器丢弃并报 duplicated 警告；本技能是牌的幕后全局执行器、不进技能栏）
	xiaobai_dabai_skill: "白",
	xiaobai_danggou: "党构",
	xiaobai_danggou_info:
			"锁定技，当你指定或成为【杀】的目标时，同时询问此【杀】目标的上家和下家与你：是否弃置两张牌令此【杀】额外结算一次，若没有角色因此濒死，唯一与你意见不一致的角色翻面。",
	xiaobai_danglian: "党连",
	xiaobai_danglian_info:
			"每回合各限一次，你不因使用或打出失去牌后，你可以横置并摸两张牌；你受到非属性伤害时，你可以重置并防止此伤害。",
	xiaobai_danming: "耽名",
	xiaobai_danming_info:
			"你使用一张牌后，可将手牌数调整至4，若因此摸牌，你选择一项：1、令此数值-1直至本轮结束。2、本回合此技能失效。",
	xiaobai_danzhi: "胆执",
	xiaobai_danzhi_info: "每回合首次使用牌后，若没有角色处于濒死状态，你可以令一名角色失去1点体力或获得此牌，然后本回合与该牌相同花色的牌被使用后，该角色回复1点体力或弃置一张牌。",
	xiaobai_daozhu: "悼主",
	xiaobai_daozhu_info:
			"每轮限一次，一名角色进入濒死状态时，你可以摸牌与交给其手牌共计三张；然后你本回合下次受到的伤害改为本次摸牌数。",
	xiaobai_dengxian: "登仙",
	xiaobai_dengxian_info:
			`觉醒技，${get.poptip("xiaobai_sanfa")}及${get.poptip("xiaobai_shidao")}所有句段均执行后，你将体力上限调整为9，然后可令一名其他角色获得一个${get.poptip("xiaobai_sanfa")}。此后你的${get.poptip("xiaobai_sanfa")}可以进行逆向转换。`,
	xiaobai_dianchi: "点赤",
	xiaobai_dianchi_info:
			"转换技，阳：当你的体力变化为1后；阴：当你回复体力至上限后，你将手牌摸至四张。",
	xiaobai_dianyi: "典仪",
	xiaobai_dianyi_info:
			"体力值最大的角色受到伤害后，若没有体力值唯一最大的角色，你可以令至少两名体力值相同的角色将手牌调整至体力值数。",
	xiaobai_diaodie: "凋蝶",
	xiaobai_diaodie_info:
			`锁定技，其他角色对你使用的与${get.poptip("xiaobai_nichang")}当前转换项相同花色的伤害类牌对你生效前，改为令你选择一项：1.删去该转换项并重置${get.poptip("xiaobai_nichang")}花色顺序；2.失去1点体力，从牌堆中获得${get.poptip("xiaobai_nichang")}中被删去的花色牌各一张。`,
	xiaobai_diefeng: "迭锋",
	xiaobai_diefeng_info:
			"出牌阶段限一次，你可以亮出牌堆底十张牌，依次将其中一张点数为K、两张颜色不同、三张类别不同、四张花色不同的牌当【杀】使用，此【杀】对手牌与底牌数相等的角色伤害+1。遇不可执行项你失去1点体力跳过之。",
	xiaobai_diefeng_damage: "迭锋",
	xiaobai_duanhuo: "断祸",
	xiaobai_duanhuo_info:
			"出牌阶段限一次，你可以获得一名其他角色所有手牌并交给其等量手牌，然后其可以横置自己。",
	xiaobai_duobi: "踱庇",
	xiaobai_duobi_info:
			"限定技，你可以将所有手牌当可对其他角色使用的【桃】使用并与目标各摸两张牌；该角色造成伤害令其他角色进入濒死后，你重置此技能。",
	xiaobai_fuguo: "赴国",
	xiaobai_fuguo_info:
			"你使用基本牌时，可以摸一张牌，然后弃置本回合弃牌堆中缺失花色数张牌。若你因此令本回合弃牌堆中出现四种花色，你本回合下次造成的伤害+1。",
	xiaobai_fulun: "富论",
	xiaobai_fulun_info:
			"出牌阶段限一次，你可以展示所有手牌，然后视为使用一张【无中生有】，若你因此获得的牌中有点数比所有展示牌小的，你可以重复此流程。",
	xiaobai_fuqing: "扶倾",
	xiaobai_fuqing_info:
			"每轮限一次，一张【杀】指定目标后，若途经你或目标为你，你可以令之无效，然后视为使用一张【以逸待劳】，然后此【杀】的使用者可使用至多X张因此弃置的牌（X为【以逸待劳】的目标数）。",
	xiaobai_gaiju: "改矩",
	xiaobai_gaiju_info:
			"每轮开始时，若你没有“矩”，你可以摸三张牌并将两张手牌置于武将牌上，称为“矩”；你使用点数不为“矩”之间的牌时弃置一张牌，其他角色弃置点数不为“矩”之间的牌后你摸一张牌。",
	xiaobai_gaiju_ju: "矩",
	xiaobai_gangjiao: "刚矫",
	xiaobai_gangjiao_info:
			"当你使用黑色锦囊牌后，可以令一名手牌数与你不同的角色将手牌数向你调整1。若其手牌数与你：不同，〖刚矫〗下次仅能对其发动；相同，其回复1点体力。",
	xiaobai_gangzao: "刚躁",
	xiaobai_gangzao_info:
			`你使用或打出牌后，你可以弃置一名手牌数为X的角色一张牌（X为你上次发动${get.poptip("xiaobai_shujian")}所满足的项数）。`,
	xiaobai_gengji: "耕积",
	xiaobai_gengji_info:
			"你可以将一张非基本牌置于牌堆底并跳过判定阶段，若如此做，结束阶段，你视为使用【五谷丰登】，且此牌仅指定有〖耕积〗的角色为目标。",
	xiaobai_gengjian: "梗谏",
	xiaobai_gengjian_info:
			"你可以将所有手牌当【无懈可击】或【杀】使用，然后本技能失效至你下一次受到伤害后，此期间内你受到伤害后，你将手牌摸至四张。",
	xiaobai_gengzhan: "耕战",
	xiaobai_gengzhan_info:
			"摸牌阶段，你可以改为弃置任意张花色不同的牌并摸两倍数量的牌。",
	xiaobai_guajie: "卦解",
	xiaobai_guajie_info:
			`锁定技，游戏开始时，你获得两个初始状态的“${get.poptip("xiaobai_piyi")}”（上限为8）；当你获得超出上限的“${get.poptip("xiaobai_piyi")}”时，替换原有之一。`,
	xiaobai_guancheng: "观承",
	xiaobai_guancheng_info:
			`转换技，每轮结束时，你可以用本轮最晚体力值变化角色的视角视为使用一张①【桃园结义】②【万箭齐发】，且此牌结算后，若你是此流程中最早体力值变化的角色，你可以发动一次交换「」内容的${get.poptip("xiaobai_zhuanyu")}。`,
	xiaobai_guanli: "观历",
	xiaobai_guanli_info:
			"回合开始时，你可以将牌堆底的至多五张牌以任意顺序置于牌堆顶；手牌数大于你的其他角色的回合结束时，你可以观看牌堆顶的五张牌并将其中一张置于牌堆底。",
	xiaobai_gushou: "诂守",
	xiaobai_gushou_info:
			"①伤害牌②锦囊牌③K点牌进入弃牌堆前，你的♠基本牌仅能当做首项的基本牌或普通锦囊牌使用，首项牌进入弃牌堆时删去之。均删去后，你分配弃牌堆中上述项牌X张（X为你以此法使用牌数）。",
	xiaobai_hengxian: "横弦",
	xiaobai_hengxian_info:
			"出牌阶段结束时，若场上存在三名角色的手牌数能构成三角形，你可以将手牌数调整为4；若构成的三角形形状存在等腰三角形，你可以选择三名能构成等腰三角形的角色，然后交换其中两名角色的手牌。",
	xiaobai_huailan: "徊澜",
	xiaobai_huailan_info:
			"你可以将两张牌当【决斗】使用，此牌额定目标数改为转化牌中【杀】的数量。此牌造成伤害时你攻击范围调整至你与受伤角色的距离，若因此减少，你摸一张牌。",
	visible_xiaobai_huailie: "明置",
	xiaobai_huailie: "怀烈",
	xiaobai_huailie_info:
			"契定技，指定或途经你的【杀】没有造成伤害而进入弃牌堆时，你可以明置一张♥牌，然后获得之。若不能，你需先「重铸三张牌」、「摸两张牌」或「获得场上一张牌」；依然不能明置♥牌，你失去1点体力且不能再如此做。",
	xiaobai_huihao: "麾号",
	xiaobai_huihao_info:
			"准备阶段，你可以摸一张牌并使用一张牌，然后你令所有其他角色依次选择一项：1.交给你一张花色相同的牌，这些牌本回合可以当无次数限制的【杀】使用；2.弃置两张花色不同的牌，视为对你使用火【杀】。若均不能执行，你摸两张牌。",
	xiaobai_huisu: "毁诉",
	xiaobai_huisu_info:
			"出牌阶段限一次，你可选择一名有牌的其他角色依次对其执行：议事，拼点，视为使用【决斗】，然后若你赢的次数大于对方，你可以重铸至多三张牌。每执行一项，若有赢的角色，其获得因上一项双方展示或失去过的手牌。（〖毁诉〗中“赢”的定义：拼点牌点数大于对方；在【决斗】中唯一对对方造成伤害的一方。）",
	xiaobai_huoyan: "火宴",
	xiaobai_huoyan_info:
			"你可以将其他角色场上一张牌移至你的场上，视为使用一张基本牌；若以此法移动装备牌，此技能失效直到你失去装备牌或手牌中的装备牌。",
	xiaobai_huqu: "狐趋",
	xiaobai_huqu_info:
			"每轮限一次，你可以将与上张被使用的牌相同花色的牌当任意基本牌使用，然后你将手牌数调整至X或令上张牌的使用者摸X张牌（X为此花色牌当前被连续使用的张数+1）。",
	xiaobai_huzhen: "斛珍",
	xiaobai_huzhen_info: "当你失去手牌后，若与你上次失去手牌的方式不同，你可以摸一张牌，相同，你可以明置一张手牌。你手牌因此变为均明置时，你可以用两张手牌交换一名其他角色三张手牌。",
	visible_xiaobai_huzhen: "明置",
	xiaobai_jianjie: "鉴戒",
	xiaobai_jianjie_info:
			"锁定技，你于出牌阶段使用牌时，若此牌与你此阶段上次使用牌的花色不同，你弃置一张牌。",
	xiaobai_jingu: "金谷",
	xiaobai_jingu_info:
			"锁定技，结束阶段，你装备区内每有一种花色，便获得本回合弃牌堆中一张【杀】或【闪】，若不足，则不足部分用【影】补齐。",
	xiaobai_jingyi: "境颐",
	xiaobai_jingyi_info:
			`锁定技，一名角色的回合结束时，若本回合没有角色受到过伤害或有角色失去过最后一张手牌，你摸一张牌。若均满足：重置${get.poptip("xiaobai_chengmo")}，当前回合角色也摸一张牌。`,
	xiaobai_jinmo: "浸墨",
	xiaobai_jinmo_info:
			"出牌阶段，你可以弃置一张牌，若之为红色，你获得进入弃牌堆的与上一张红色牌（单张进入的）之间的所有黑色牌（单张进入的），且此技能本阶段失效。",
	xiaobai_jinti: "进替",
	xiaobai_jinti_info:
			"出牌阶段限一次，你可以依次：摸牌至四张，使用一张牌，使用一张牌，使用一张牌，使用一张牌。因此使用的牌于“摸牌至四张”前不受次数限制，之后需为本回合未被使用过的花色的牌。然后你交换“摸牌至四张”和最后执行的项。",
	xiaobai_jinwei: "金围",
	xiaobai_jinwei_info:
			"一名角色使用【闪】时，你可以将武将牌翻面，然后无效之。若你的武将牌因此翻至正面，本回合你可以以此法无效任意基本牌或普通锦囊牌。",
	xiaobai_jiudian: "究典",
	xiaobai_jiudian_info:
			"每回合限一次，其他角色可以赠予你一张“小白杯”武将，然后摸一张牌；你可以重铸所有“小白杯”武将以视为使用一张本轮没有角色使用过的基本牌或普通锦囊牌。",
	xiaobai_jiudian_gift: "究典",
	xiaobai_jiudian_gift_info:
			"每回合限一次，出牌阶段，你可以赠予一名拥有〖究典〗的其他角色一张“小白杯”武将，然后摸一张牌。",
	xiaobai_jiuzheng: "咎征",
	xiaobai_jiuzheng_info:
			"每回合限一次，你可以将至少一张牌置于牌堆顶以视为使用目标数上限为X的【杀】（无距离限制）。若如此做，回合结束时，你亮出牌堆顶的X张牌并依次使用，然后每有一张牌不能使用，你失去1点体力。（X为你以此法置于牌堆顶的牌数）",
	xiaobai_jixun: "羁讯",
	xiaobai_jixun_info:
			"出牌阶段限一次，你可以获得一名其他角色两张牌，并令其此回合结束后收回这些牌，然后其可以视为使用一张由你指定目标的【杀】（无视距离），否则其只能从弃牌堆收回之。",
	xiaobai_jufen: "俱焚",
	xiaobai_jufen_info:
			"限定技，出牌阶段，若你没有手牌，你可以对自己造成1点火焰伤害，然后获得所有本回合进入弃牌堆的牌。",
	xiaobai_julan: "聚澜",
	xiaobai_julan_info: "连招技（基本牌），你摸连招条件数张牌，然后你将一个\u201C基本牌\u201D加入连招条件。你处于连招进度时，可以将一张牌当【趁火打劫】使用，若此【趁火打劫】展示的为基本牌，则改为由你选择令使用者获得此牌或令其受到1点伤害。",
	xiaobai_junjin: "浚金",
	xiaobai_junjin_info:
			"当你使用牌时，若有角色本回合使用过与之类型相同但花色不同的牌，你可以重铸一张牌，若此牌为即时牌，你可令此牌多指定一个目标，若此牌造成伤害或重铸了装备牌，你本回合下次摸牌数+1。",
	xiaobai_kanwu: "勘物",
	xiaobai_kanwu_info:
			"每轮开始时，你可以令所有角色轮流弃置一张牌（无牌跳过），直到类型与花色均出现相同；本轮限X次，符合这一组合的牌进入弃牌堆后，你可以获得之（X为此法弃置的牌数）。",
	xiaobai_kenyan: "恳言",
	xiaobai_kenyan_info:
			"你可以将一张手牌展示并置于牌堆顶，然后视为使用你本回合使用的上一张不以此法使用过的基本牌或普通锦囊牌（无次数限制）；这两张牌需至少满足X项以下条件：1.颜色相同；2.类型相同；3.同为伤害或非伤害牌（X为本轮此技能的发动次数）。",
	xiaobai_kuotao: "括涛",
	xiaobai_kuotao_info: `${get.poptip("xiaobai_julan")}中断后，若与上次导致中断的牌类别相同，你本局游戏出牌阶段使用【杀】的次数+1；否则你可以将本局游戏出牌阶段使用【杀】的次数或连招条件减少至1，然后于当前阶段结束时视为使用一张多展示X张牌的【兵临城下】（X为减少值）。`,
	xiaobai_lanfu: "览赋",
	xiaobai_lanfu_info:
			"若你的手牌数不为全场最多，有锦囊牌被弃置后，你可以将之置于牌堆底，然后摸一张牌；若你的手牌数为全场最多，则你摸牌可以改为从牌堆底摸牌。",
	xiaobai_leicheng: "垒城",
	xiaobai_leicheng_info:
			"当你使用装备牌时，可以选择一项：1.将上一名使用装备牌的角色的一张牌当【以逸待劳】对你使用。2.摸至四张牌，然后有角色下次使用装备时，其弃置你一张手牌。",
	xiaobai_liangzhong: "量忠",
	xiaobai_liangzhong_info:
			"每回合限一次，当你造成或受到伤害时，你可以令受伤角色将手牌以任意顺序与牌堆顶的三张牌交换，若手牌变化数等于其体力值，防止此伤害。",
	xiaobai_lianzhi: "连帜",
	xiaobai_lianzhi_info:
			"当你失去最后一张手牌后，你可以获得三张【影】；当你失去手牌中最后一张【影】后，你可以展示手牌（无牌则不展示），摸三张牌。",
	xiaobai_liehe: "列合",
	xiaobai_liehe_info:
			"你失去过牌的回合结束时，可令你或当前回合角色执行恰好能使装备区牌数等于对方的一项：1.使用一张装备牌；2.收回自己装备区的一张装备牌；3.将自己装备区的一张装备牌移给对方。",
	xiaobai_liewu: "烈忤",
	xiaobai_liewu_info: "每轮限一次，你的牌响应其他角色使用的黑色牌后，你可以弃置任意张类别不同的牌对其造成X点伤害，其因此进入濒死状态时，其可以回复至X点体力并令你摸X张牌（X为你弃置的牌数）。",
	xiaobai_liguang: "离光",
	xiaobai_liguang_info:
			"锁定技，当你造成或受到伤害后，受伤角色需以一张手牌交换牌堆顶的牌，否则伤害来源视为使用【洞烛先机】。",
	xiaobai_lincai: "遴才",
	xiaobai_lincai_info:
			`当你受到伤害后，你可以令一名装备区牌数不大于X的角色摸两张牌（X为${get.poptip("xiaobai_jinti")}中“摸至四张”之前的项数）。`,
	xiaobai_linji: "凛脊",
	xiaobai_linji_info:
			"你的体力值每回合首次发生变化时，当前回合角色须将两张牌置于牌堆顶或牌堆底，然后其可以从另一端摸两张牌，防止此体力变化。",
	xiaobai_liufang: "流芳",
	xiaobai_liufang_info: "每回合限一次，你需要使用基本牌时，你可以翻转一张或三张手牌，若明置牌颜色数为一，你弃置所有暗置牌，然后视为使用之。",
	visible_xiaobai_liufang: "明置",
	xiaobai_liuyu: "流玉",
	xiaobai_liuyu_info:
			"每轮限一次，当你的手牌数与本回合弃牌堆牌数变为相等后，则你可以交换两者，视为对当前回合角色使用【桃】或【无中生有】，若其不为你，你可以移动场上一张牌至你的区域。",
	xiaobai_luedu: "掠都",
	xiaobai_luedu_info:
			"每轮限一次，其他角色的结束阶段，你可以重铸至多体力值张牌并视为对其使用【火攻】或【趁火打劫】。若你因此获得或弃置的牌为本次重铸过的花色，你可于结算后摸两张牌，再视为对其使用另一者。",
	xiaobai_lvgu: "履骨",
	xiaobai_lvgu_info:
			"出牌阶段，你可以观看牌堆底一/三张牌，然后选择两项：1.调整手牌数至三/一（每回合各限选一次）；2.可使用其中一张不为【杀】的牌；3.失去1点体力。",
	xiaobai_lvjie: "履阶",
	xiaobai_lvjie_info:
			"每轮每项限一次，①你造成伤害后，②装备牌置入你的装备区后，你可以视为使用一张【树上开花】；若你于此时机以此法获得的牌为此前唯一最多，你摸一张牌；然后若你发动过另一项且两项均以此【树上开花】摸过至少三张牌，你移动场上一张牌。",
	xiaobai_manyi: "蛮异",
	xiaobai_manyi_info:
			`结束阶段，你可以选择一项：1.对一名与你本回合开始时势力相同但此时不同的角色造成1点伤害；2.令一名与你此时势力相同的角色摸两张牌。${get.poptip("rule_beishui")}：本局游戏你不能变更至本回合开始时的势力。`,
	xiaobai_meijian: "美谏",
	xiaobai_meijian_info:
			"每轮限一次，当一名其他角色获得或失去手牌后，若其成为全场手牌数最大或最小的角色，你可以与其依次将手牌数调整至满足另一者的角色数，若你调整的牌数小于其，其可以获得你因此弃置或摸的牌。",
	xiaobai_minnian: "泯念",
	xiaobai_minnian_info:
			"每回合限一次，当你进入濒死状态时，你可以将手牌数调整为X（X为你的体力上限），然后横置两名角色，若其中包含你，你回复至1点体力。",
	xiaobai_mozhuan: "墨撰",
	xiaobai_mozhuan_info:
			"转换技，你可以将X+1张黑色牌或非基本牌当任意基本牌使用或打出（X为跨越的项数）：①【杀】；②【酒】；③【闪】；④【桃】。若均为黑色非基本牌，结算后你令一名角色获得一张【影】。",
	xiaobai_nianxing: "辇幸",
	xiaobai_nianxing_info:
			"每回合限一次，你可以使用或弃置一张装备牌，视为使用一张【无懈可击】或【闪】，当你选择了“弃置”或“使用【闪】”后，删去对应的另一选项。",
	xiaobai_nichang: "霓裳",
	xiaobai_nichang_info:
			"转换技，当你需使用基本牌时，然后重铸你区域内的一张①♥②♠③♣④♦牌，以此法重铸X张牌后你视为使用之；当你本轮第四次以此法使用牌时，你令所有其他角色翻面。（X为当前你手牌中的花色数；重铸过程中你可以取消，取消则视为放弃使用）",
	xiaobai_nirao: "逆饶",
	xiaobai_nirao_info:
			"每名角色的回合限一次，一名角色不因使用或打出失去牌后，若其已横置，你可以令其摸两张牌，然后若其手牌数大于体力上限，重置其武将牌。",
	xiaobai_nisi: "猊伺",
	xiaobai_nisi_info:
			"魏势力技，当你对其他角色造成或受到其他角色造成的伤害后，你可以与其同时选择一项：1.变更势力至蜀；2.摸一张牌；若你与其选择项不同，则你获得其一张牌。",
	xiaobai_pantan: "叛探",
	xiaobai_pantan_info:
			`出牌阶段限一次，你可以将一张牌当【知己知彼】使用，若你因此转化与观看的牌中包含：伤害牌，你摸一张牌；相同牌名，你视为使用【决斗】。${get.poptip("rule_chengshi")}：你变更势力。`,
	xiaobai_pingfeng: "屏风",
	xiaobai_pingfeng_info:
			`每回合限一次，手牌数小于所有邻家的角色成为伤害牌目标后，你可以弃置其一名邻家的一张手牌，若因此使${get.poptip("xiaobai_xunlong")}角色手牌数各不相同，此牌对其无效。`,
	xiaobai_piyi: "辟易",
	// ⚠️ 「【无懈可击】」是动态描述的锚点，改文案时别动它（见 translate/dynamicTranslate.js 的 xiaobai_piyi）
	xiaobai_piyi_info:
			"每轮每个“辟易”限一次，你可以以【八卦阵】的方式使用「【无懈可击】」（判定为红色才生效）；若抵消了其他角色使用的普通锦囊牌，且你没有此牌名的“辟易”，你获得一个单独的“辟易”，然后将此“辟易”内的「」改为你抵消的牌名。",
	xiaobai_piyun: "披云",
	xiaobai_piyun_info:
			"每回合结束时，你可以令本回合弃置过牌的所有角色各摸一张牌，然后这些角色与你同时展示一张基本牌或普通锦囊牌，若有其他角色与你展示的牌名相同，你可以视为使用一张与你展示的牌同名的牌。",
	xiaobai_qianren: "谦仁",
	xiaobai_qianren_info:
			"每阶段限一次，当你造成伤害时，你可防止之并将手牌数摸至恰比全场最大者少一；你可将以此法获得的牌当【无懈可击】于你回合内使用。",
	xiaobai_qianxiang: "乾象",
	xiaobai_qianxiang_info:
			"一名角色回合结束时，若你本回合获得且失去过牌，你观看牌堆顶X张牌并可以使用其中一张，若你未以此法使用牌，则你可将手牌数调整为X（X为本回合你获得与失去牌数的差值且至多为5）。",
	xiaobai_qieshou: "且守",
	xiaobai_qieshou_info:
			`你可以将一张装备牌作为【闪】使用或打出，若此做，你可以令一名其他角色获得此牌，然后若其没有${get.poptip("xiaobai_qietian")}，你可以失去此技能并令其获得${get.poptip("xiaobai_qietian")}。`,
	xiaobai_qietian: "且佃",
	xiaobai_qietian_info:
			`一名角色的结束阶段，你可将一张黑色牌当【无中生有】使用并交给其一张牌，然后若其没有${get.poptip("xiaobai_qieshou")}，你可以失去此技能并令其获得${get.poptip("xiaobai_qieshou")}。`,
	xiaobai_qingjie: "清节",
	xiaobai_qingjie_info:
			"当你不因使用或打出而失去牌后，若回合角色当前剩余使用【杀】次数为：0，你摸一张牌；大于0，令之-1。",
	xiaobai_qinrong: "亲戎",
	xiaobai_qinrong_info:
			"摸牌阶段，你可以改为视为使用一张【远交近攻】，然后你与此牌的目标议事，若议事有结果，其变更势力至与你相同。",
	xiaobai_qiudao: "求道",
	xiaobai_qiudao_info:
			"没有字母牌被使用过的回合结束时，你可以观看牌堆顶至多五张牌，然后使用其中最后一张牌，若你以此法使用了字母牌，则你获得其余牌，并可将其中任意张置于牌堆底。（字母牌：点数为A/J/Q/K的牌）",
	xiaobai_quanqing: "权倾",
	xiaobai_quanqing_info: "限定技，当你参与的议事结束后，你可以弃置所有与你意见不相同的牌，然后你摸等量的牌。",
	xiaobai_quanxi: "绻膝",
	xiaobai_quanxi_info:
			"出牌阶段，你可视为对一名角色使用【树上开花】，然后受到其造成的1点伤害。",
	xiaobai_quanyi: "权宜",
	xiaobai_quanyi_info:
			"每轮限一次，你的上家回合结束时，你可以与下家交换位置，然后可视为使用一张未以此法使用过的基本牌或普通锦囊牌，若你曾与该角色交换过位置，则你再视为使用任意张以此法使用过的牌，然后失去此技能。",
	xiaobai_renxie: "衽挟",
	xiaobai_renxie_info:
			"你使用伤害牌指定目标后，可令目标角色依次交给你至少一张牌，则将此牌的伤害值改为你手牌中缺少的类别数。目标角色因此受到伤害后，其可以令你获得其一张牌，然后回复1点体力。",
	xiaobai_rongai: "荣哀",
	xiaobai_rongai_info:
			"每轮各限一次，其他角色的回合开始时，你可以将手牌数调整为1或4，回合结束时，若你本回合受到过伤害，你将手牌数调整为另一值。",
	xiaobai_sanfa: "三法",
	xiaobai_sanfa_info:
			"你可以将一张【杀】当雷【杀】使用，然后若此【杀】：造成伤害，转换牌名依次添加火【杀】、冰【杀】；未造成伤害，转换底牌依次添加基本牌、普通锦囊牌。",
	xiaobai_shanzi: "擅恣",
	xiaobai_shanzi_info:
			`每轮开始时，你可以令一号位角色交给你一张牌，然后若你的手牌数：为全场最多，你本轮视为拥有“${get.poptip("xiaobai_shanzi_feiyang")}”和“${get.poptip("xiaobai_shanzi_bahu")}”；不为全场最多，其可以令你的${get.poptip("xiaobai_quanqing")}视为未发动过。`,
	xiaobai_shanzi_feiyang: "飞扬",

	xiaobai_shanzi_bahu: "跋扈",

	xiaobai_shashi: "杀噬",
	xiaobai_shashi_info:
			"连招技（牌+牌+牌），你可以摸X张牌，然后将连招条件依次改为这三张牌的类别，当你造成伤害令其他角色进入濒死状态后，重置此技能的连招条件（X为三张牌中被响应的牌数）。",
	xiaobai_shegeng: "舌耕",
	xiaobai_shegeng_info:
			`出牌阶段限一次或当你受到伤害后，你可以对一名除伤害来源外的其他角色发动“${get.poptip("xiaobai_yanjiao_minus")}”。若你因此获得的牌数不为较少，你下一次发动“挑衅”时额外弃置一张牌。`,
	xiaobai_shendian: "神点",
	xiaobai_shendian_info:
			"结束阶段，你可以重铸X次一张牌。发动期间本回合弃牌堆每有一种花色的牌数翻倍，你便选择一次：1.摸一张牌；2.弃置一名角色一张牌（X为发动前本回合弃牌堆的牌数且至多为20）。",
	xiaobai_shidao: "释道",
	xiaobai_shidao_info:
			`造成过属性伤害的回合结束时，你可以重铸一张牌，若此牌为当前${get.poptip("xiaobai_sanfa")}的转换底牌，你摸一张牌；转换牌名，你对一名其他角色造成1点属性伤害（属性由你从本回合造成过的属性伤害中选择）。`,
	xiaobai_shilang: "逝浪",
	xiaobai_shilang_info:
			"锁定技，一个势力的“小白杯”武将从牌堆中全部消逝后，你减1点体力上限，摸2张牌，然后获得一层永久的【酒】效果。",
	xiaobai_shipin: "施贫",
	xiaobai_shipin_info:
			"你使用非伤害牌后，可以令一名体力值或手牌数最低的非当前回合角色摸一张牌，然后可以令其选择一项：1.可以用一张牌替换其未参与的一张延时拼点牌；2.本回合移出游戏。",
	xiaobai_shiqi: "噬契",
	xiaobai_shiqi_info:
			"限定技，一名角色使用装备牌后，你可视为使用【过河拆桥】。技能行置期间，其他角色可于其准备阶段视为对你使用【借刀杀人】，你因此造成伤害后，重置本技能。",
	xiaobai_shuanglv: "爽律",
	xiaobai_shuanglv_info:
			"锁定技，你成为牌的目标后，失去此技能，与使用者各摸一张牌；回合结束时，你失去此技能和一点体力。",
	xiaobai_shubian: "纾边",
	xiaobai_shubian_info:
			`结束阶段，你可令任意名体力值不大于你的角色可以同时展示手牌并弃置其中的伤害牌，若展示者/未展示者唯一，则你令其摸未展示角色数量张牌/展示其的手牌且可以用这些牌对其发动${get.poptip("xiaobai_zhanwei")}。`,
	xiaobai_shujian: "疏谏",
	xiaobai_shujian_info:
			"当你成为♥牌、基本牌或你使用的牌的目标后，你可以令一名不为当前回合的角色摸一张牌，若该牌：仅满足两项，你可以多选择一名角色；均满足，被选择的角色可改为回复1点体力。",
	xiaobai_sifeng: "司酆",
	xiaobai_sifeng_info:
			`你曾登场过的额定回合开始前，你可以令当前回合角色选择一项：1.交给「你」一张牌；2.「你」对其发动对应的${get.poptip("xiaobai_xianzai")}效果。若其已死亡，你令一名角色执行此额定回合；若你已死亡，你依然可以发动此技能，但选项中的「你」改为「一号位」。`,
	xiaobai_suli: "肃吏",
	xiaobai_suli_info:
			"其他角色于其回合内首次使用点数不为“矩”之间的牌时，你可以对其造成1点伤害，然后你选择一项：<br>1.用一张点数为“矩”之间的牌替换一张“矩”；<br>2.失去1点体力，然后重铸所有“矩”。",
	xiaobai_supian: "素翩",
	xiaobai_supian_info:
			"你可以重铸X张牌并使用其中一张牌，然后此段失效至有X张牌被使用后。当你回复体力后，你可以令任意名手牌数为X的角色翻倍手牌数。（X为你场上的花色数）",
	xiaobai_suye: "肃野",
	xiaobai_suye_info:
			"当你使用或响应伤害牌后，你可以令一名手牌数不为众数的角色将手牌数向众数摸或弃置一张，若其手牌数因此变为众数，你摸两张牌。",
	xiaobai_tanxu: "探虚",
	xiaobai_tanxu_info:
			"出牌阶段限一次，你可以获得一张【影】然后令一名其他角色视为对你使用【推心置腹】。此牌结算后你展示所有手牌，若其中有【影】，你可以对其造成1点伤害。",
	xiaobai_tianfa: "田法",
	xiaobai_tianfa_info:
			`每轮开始时，你可以令至多三名角色于本轮获得${get.poptip("xiaobai_gengzhan")}。你可以将因此弃置的牌置于牌堆底。本轮结束时，因此弃置牌最多的角色回复1点体力。`,
	xiaobai_tianfa_bottom: "田法",
	xiaobai_tongyan: "通言",
	xiaobai_tongyan_info:
			"你可以将包含你在内的任意名角色共三张手牌当一张不可响应的【无懈可击】使用，若其中点数最大的不为你的牌，此技能本轮失效。",
	xiaobai_tucun: "图存",
	xiaobai_tucun_info:
			`锁定技，当你受到伤害或因弃置而失去牌后，你废除一个装备栏，然后隐匿。当你登场时，若此时为：其他角色的回合，你对其发动一次${get.poptip("xiaobai_xingluan")}；自己的回合：直到下次你进入隐匿状态，你使用的牌无法被响应。`,
	xiaobai_wange: "枉恶",
	xiaobai_wange_info:
			`其他角色可以对你使用装备牌，然后若你本轮：发动过${get.poptip("xiaobai_luedu")}，重置之；使用过伤害牌的次数大于装备区内的牌数，你失去1点体力。`,
	xiaobai_wangxiu_ziyi: "滋义",
	xiaobai_wangxiu_ziyi_info:
			"你或你攻击范围内的角色成为伤害牌的唯一目标时，你可以将至少三张牌置于牌堆顶以取消之。其中，【杀】计入两张，【闪】改为重铸，【桃】改为交出。",
	xiaobai_weidang: "巍荡",
	xiaobai_weidang_info:
			"出牌阶段，你可以重铸两张牌（花色不能是本回合进入过弃牌堆的花色），视为对一名其他角色使用【桃】或【决斗】，然后其可以对你也如此做或将手牌摸至上限。",
	xiaobai_weijiu: "委纠",
	xiaobai_weijiu_info:
			`准备阶段，你可以令至多三名不同的角色获得${get.poptip("xiaobai_zhangchong")}至你下回合开始。`,
	xiaobai_weilv: "威旅",
	xiaobai_weilv_info:
			"出牌阶段各限一次，你可以：1.弃置一张【杀】令下一张被使用的【闪】无效；2.弃置一张【闪】令下一张被使用的【杀】无效；3.弃置两张基本牌，令下一张被使用的基本牌或普通锦囊牌无效。选择完成后，你摸X张牌（X为你弃置牌的数量）。",
	xiaobai_weilv_backup: "威旅",
	xiaobai_weishi: "慰释",
	xiaobai_weishi_info:
			"与你距离为1以内的角色受到伤害后，你可以交给伤害来源一张手牌，伤害来源可改为令受伤角色获得，若其如此做，这些角色各摸一张牌。",
	xiaobai_xiancu: "羡簇",
	xiaobai_xiancu_info:
			"一名角色于其出牌阶段或你濒死对其求【桃】时，可以将两张与本回合进入弃牌堆花色均不同的牌当【桃】对你使用。",
	xiaobai_xiancu_o: "羡簇",
	xiaobai_xianzai: "显灾",
	xiaobai_xianzai_info:
			"隐匿技，你前两次登场的回合结束后，再次隐匿。你首次登场后，令一名角色摸两张牌，然后其明置一张手牌，令该牌视为【毒】；第二次登场后，你重复横置一名角色，视为对其使用【火攻】直到你未造成伤害；第三次登场后，你将手牌摸至四张并与当前回合角色交换手牌。",
	visible_xiaobai_xianzai: "显灾",
	xiaobai_xianzai_effect1: "虫入人耳",
	xiaobai_xianzai_effect2: "大火及宫",
	xiaobai_xianzai_effect3: "置腹相谈",
	xiaobai_xiaohuang: "嚣獚",
	xiaobai_xiaohuang_info:
			`出牌阶段限一次或当你造成伤害后，你可以对一名手牌数不小于体力值的其他角色发动“挑衅”。若其因此使用【杀】或被弃置了装备牌，你下一次发动“${get.poptip("xiaobai_yanjiao_minus")}”时额外亮出一张牌。`,
	xiaobai_xiaohuang_damage: "嚣獚",
	xiaobai_xiaoxin: "消心",
	xiaobai_xiaoxin_info:
			"每回合限一次，其他角色受到伤害后，你可以与其同时弃置一张牌，若这两张牌的点数相差不大于3，其回复1点体力。",
	xiaobai_xincheng: "心逞",
	xiaobai_xincheng_info:
			"锁定技，结束阶段，你须视为对自己使用至少一张【火攻】（至多五张）；因此失去手牌中所有黑色牌后，你展示手牌并摸四张牌。",
	xiaobai_xingluan: "幸乱",
	xiaobai_xingluan_info:
			"锁定技，结束阶段，你选择一项，令你与一名其他角色依次：1.视为对对方使用一张【杀】或【过河拆桥】；2.重铸两张牌，你获得其重铸的非装备牌，其获得你重铸的装备牌。",
	xiaobai_xingzu: "兴族",
	xiaobai_xingzu_info:
			"锁定技，游戏开始时，你选择一名其他角色：其摸牌阶段多摸一张牌且手牌上限+1；其因弃置或打出而失去牌后，你摸一张牌（每回合至多摸5张）；其死亡后，你直接死亡。",
	xiaobai_xiongchen: "凶谶",
	xiaobai_xiongchen_info:
			"锁定技，你的判定流程改为依次亮出牌堆顶牌直到出现【杀】，你令此【杀】作为你的判定牌，然后获得其余亮出的牌；若牌堆在此流程中洗牌，你分配3点雷电伤害并终止此次判定。",
	xiaobai_xuanbian: "玄辩",
	xiaobai_xuanbian_info:
			`每轮每项限一次，其他角色使用${get.poptip("xiaobai_gushou")}被删去项牌后，你可以与其依次展示一张手牌：展示牌为${get.poptip("xiaobai_gushou")}当前首项者获得一张【影】，展示牌与使用牌类型相同者摸一张牌，然后你弃置K点的展示牌并重置${get.poptip("xiaobai_gushou")}。`,
	xiaobai_xuanbian_append:
			'<span style="font-family: yuanli"><li>作者注：使用牌匹配多个已删去项时，按K点牌＞锦囊牌＞伤害牌的顺序优先消耗；已触发过的项顺延至下一个匹配项。</li></span>',
	xiaobai_xuancheng: "旋尘",
	xiaobai_xuancheng_info:
			"出牌阶段开始时，你可以选择一项，当你获得牌或造成伤害时改为另一项，本回合：1.你的【杀】视为任意单目标普通锦囊牌，其他角色的【闪】视为【无懈可击】；2.你的非基本手牌视为无次数限制的【杀】，其他角色的非基本手牌视为【闪】。",
	xiaobai_xuancheng_o: "旋尘",
	xiaobai_xuancheng_self: "旋尘",
	xiaobai_xuanfu: "喧富",
	xiaobai_xuanfu_info:
			"出牌阶段限一次，你可以与一名其他角色拼点，拼点牌牌名在本局使用的牌库中更少者视为再赢一次；花色在场上更少者视为再赢一次。赢的更多者获得场上至多其赢的次数张牌，更少者可对对方使用其没赢的次数张【杀】。",
	xiaobai_xuanyu: "悬鱼",
	xiaobai_xuanyu_info:
			"当你获得牌后，若你的宝物栏内没有牌，你可以将其中一张非装备牌置入宝物栏；否则你可以回复1点体力，然后若此时不是你的回合，则你需将这些牌置入弃牌堆。",
	xiaobai_xuanyubao_skill: "悬鱼宝物",
	xiaobai_xuanyubao_skill_info: "当你失去牌后，你可以选择从牌堆顶或底进行一次判定，若判定牌颜色与此牌的颜色相同，你获得此判定牌。",
	xiaobai_xuehan: "血扞",
	xiaobai_xuehan_info:
			"当一名没有「血扞」牌的角色受到伤害时，你可以将若干张其装备区内的牌置于其武将牌上，令此伤害-1；当一名角色使用一种花色的牌后，其可以移去其武将牌上所有此花色的「血扞」牌并摸等量张牌。",
	xiaobai_xuehan_mark: "血扞",
	xiaobai_xunlong: "寻龙",
	xiaobai_xunlong_info:
			"每轮开始时，你可以选择任意名座次相邻的角色。其每回合首次造成伤害后，若所选角色手牌数各不相同/完全相同，你可以令其摸/弃两张牌。",
	xiaobai_xunlu: "寻鹿",
	xiaobai_xunlu_info:
			`一名角色于其回合内第二次摸牌或第二次弃牌时，你可以与其各摸一张牌；其本回合下次造成伤害时，你失去1点体力令此伤害+1；发动此技能后，此技能失效直到你拒绝发动${get.poptip("xiaobai_zhuizhu")}。`,
	xiaobai_yangying: "炴营",
	xiaobai_yangying_info:
			"结束阶段，你可以重铸任意名角色共计三张牌，若均为你的牌，你可以依次蓄谋之；否则失去基本牌的角色可以将一张牌当【火攻】或火【杀】对你使用。",
	xiaobai_yanhuo: "言祸",
	xiaobai_yanhuo_info:
			"转换技，阳：准备阶段，你可以进行一次【闪电】判定；阴：其他角色的结束阶段，其可以令你执行阳项，若你因此进入濒死状态，删去〖言祸〗转换技标签。",
	xiaobai_yanjiao_minus: "严教",
	xiaobai_yanzai: "妟灾",
	xiaobai_yanzai_info:
			"转换技，其他角色使用装备牌后，若没有角色处于濒死状态，其可以视为对你使用①【过河拆桥】②【借刀杀人】，本回合下次有牌离开你区域时，你可以将之交给一名其他角色。",
	xiaobai_yaozheng: "爻证",
	xiaobai_yaozheng_info:
			"轮次开始时，你可以将黑色牌和红色牌各一张牌置于牌堆顶，然后你于本轮以下时机可以卜算共计六张牌：准备阶段；出牌阶段限一次；本轮结束时。",
	xiaobai_yifa: "倚阀",
	xiaobai_yifa_info:
			"当你的手牌数为唯一众数时，若其他角色的手牌数与你：相同，则你们可以对彼此使用【桃】或装备牌，然后摸一张牌；不同，你们彼此之间互相造成伤害时，此伤害+1。",
	xiaobai_yingying: "营盈",
	xiaobai_yingying_info:
			`你可以将手牌数调整为手牌上限，视为使用或打出一张基本牌。若你因${get.poptip("xiaobai_yingying")}累计的摸牌数大于弃牌数，则你只能通过弃牌发动${get.poptip("xiaobai_yingying")}。`,
	// 引瀚：明置/暗置用的是引擎 visible_ 前缀 gaintag（知识库第 369 行：visible_ 是点手牌数浮窗的唯一通行证），
	// 缺这条翻译时浮窗会直接显示 gaintag id
	visible_xiaobai_yinhan: "明置",
	xiaobai_yinhan: "引瀚",
	xiaobai_yinhan_info:
			"锁定技，若最后进入弃牌堆的是黑色牌，你以明置替代使用，以交给替代打出；反之，你以暗置替代使用，以重铸替代弃置。",
	xiaobai_yinhan_append:
			'<span style="font-family: yuanli"><li>作者注：在牌的结算中，对于装备牌和延时锦囊牌，明置不影响他们要去的结算区域，因此技能中的明置代替使用，实际上是“明置即时牌代替使用锦囊牌”，而“暗置代替使用”首先要满足牌必须是明置的，因此达成了锁牌的效果。</span>',
	xiaobai_yishi: "益市",
	xiaobai_yishi_info:
			`出牌阶段限一次，你可以弃置手牌中一种类别的牌并展示牌堆底的等量张牌，然后将其中其他类别的牌分配给任意名角色，因此获得牌的体力值最小的角色获得${get.poptip("xiaobai_gengji")}。`,
	xiaobai_yizuo: "翼佐",
	xiaobai_yizuo_info:
			"一名角色的出牌阶段开始时，你可以令其观看你的手牌，你与其同时选择其中一种花色（本轮已选择过的除外），然后你可以将被选择的花色牌当【无中生有】或【桃】对你或其使用；若你与其选择花色不同，你失去1点体力，移去本轮已被选择过的花色。",
	xiaobai_yongchong: "用宠",
	xiaobai_yongchong_info:
			"每回合限一次，当你失去牌后，若本轮你只失去过该颜色的牌，你可以摸两张牌；若你因失去以此法获得的牌而发动〖用宠〗，你失去此技能。",
	xiaobai_yongchong_tag: "用宠",
	xiaobai_yongshi1: "咏史",
	xiaobai_yongshi1_info:
			"出牌阶段限一次，你可以将一张牌交给其他角色并令其获得一层〖咏史〗，其选择一项：1.使用此牌且可以额外结算一次，失去〖咏史〗；2.弃置此牌，其再获得一层〖咏史〗。持有〖咏史〗的角色也可以发动此技能（出牌阶段限一次，每层限一次，交给不持有〖咏史〗的角色）。",
	xiaobai_yongshi_holder: "咏史",
	xiaobai_youbai: "游摆",
	xiaobai_youbai_info:
			"每回合限一次，你不因使用或打出失去手牌后，你可以依次选择一名装备区牌数最多的角色与一名手牌数最多的角色各摸一张牌。若两者为不同角色，则你可以移动场上一张牌。",
	xiaobai_youjian: "忧谏",
	// 牌 gaintag 条目（呈现标准第一节：gaintag 必有 name）：换来的伤害牌角标显示"忧谏"
	eternal_xiaobai_youjian: "忧谏",
	xiaobai_youjian_info:
			"出牌阶段限一次，你可以观看一名其他角色所有手牌并用至多两张手牌交换其中等量的牌。你于本回合使用以此获得的伤害牌后，可与其各摸一张牌。",
	xiaobai_yujie: "预诫",
	xiaobai_yujie_info:
			"每轮限一次，一名角色的回合开始时，你可以将另一名角色（上轮以此法移出过的角色除外）于本回合移出游戏。其回到游戏时，移出期间每有一种花色的牌被使用或打出，其便摸一张牌。",
	xiaobai_yushi: "预识",
	xiaobai_yushi_info:
			"每轮开始时，你声明三张不同的锦囊牌名，本轮内你可以将一张牌当【无懈可击】用于抵消这些牌；本轮结束时，你可以摸X张牌，然后〖预识〗下一次发动不能声明这三张牌（X为本轮被你抵消过的牌数）。",
	xiaobai_zhangchong: "彰重",
	xiaobai_zhangchong_info:
			"你对另一名有「彰重」的角色造成伤害后，获得其一张牌。",
	xiaobai_zhanwei: "斩威",
	xiaobai_zhanwei_info:
			"出牌阶段，你可以弃置X张伤害牌并对一名其他角色造成1点伤害。然后若其为体力值最大的角色，你可以对其使用任意张以此法弃置的牌（X为其已损失的体力值+1）。",
	xiaobai_zhenggu: "铮骨",
	xiaobai_zhenggu_info:
			"当你造成或受到伤害时，你可以翻倍此伤害，然后直到伤害来源体力值发生变化或你死亡，〖铮骨〗失效且其使用基本牌或普通锦囊牌只能指定你为目标。",
	xiaobai_zhenglie: "铮烈",
	xiaobai_zhenglie_info:
			"每回合限一次，你可以将三张手牌当【无懈可击】或【决斗】使用，此牌结算后，你可以使用任意张红色底牌，若该转化牌未被其他角色响应，则你使用的底牌不能被响应。",
	xiaobai_zhenlv: "贞律",
	xiaobai_zhenlv_info:
			`你使用过牌的回合内，【无懈可击】能且仅能以收回一张装备牌的方式视为使用。且使用后，使用者获得${get.poptip("xiaobai_shuanglv")}。`,
	xiaobai_zhenlv_g:"贞律",
	xiaobai_zhenyi: "振义",
	xiaobai_zhenyi_info:
			"每回合各限一次，若你的手牌数不为全场最少，你可以将手牌弃置至全场最少并视为使用不可响应且伤害+1的【杀】；手牌数大于你的其他角色可以将手牌弃置至与你相同并视为使用【桃】。",
	xiaobai_zhenyi_o: "振义",
	xiaobai_zhini: "指逆",
	xiaobai_zhini_info:
			"准备阶段，你可以选择一名其他角色并依次执行下列操作：展示其三张牌；重铸其两张牌；弃置其一张牌（不足则改为全部手牌）。然后若此过程中出现过三张伤害牌，你对其造成1点伤害；三次均出现伤害牌，其翻面。",
	xiaobai_zhiwen: "鸷刎",
	xiaobai_zhiwen_info:
			"你可以将三张牌或最后一张手牌当无次数限制的【杀】或【决斗】使用，然后你选择一项：1.下次仅能以另一种方式转化；2.下次仅能转化为另一种牌名。背水：此牌对其他角色造成的伤害+1，并依次执行上述所有选项。",
	xiaobai_zhongxi: "忠惜",
	xiaobai_zhongxi_info:
			`你/上次${get.poptip("xiaobai_youjian")}交换牌的目标的弃牌阶段开始时，其/你可以弃置至多X张手牌令你/其手牌上限增加等量，然后你可以令因此弃置了X张或全部手牌的角色回复1点体力或摸两张牌（X为本回合角色需弃置的牌数）。`,
	xiaobai_zhoubi: "骤笔",
	xiaobai_zhoubi_info: `当你需要使用基本牌时，可以弃置本回合角色一张牌，然后若：该牌字数比上一次更多，你视为使用之；点数比上一次更小，你将手牌数摸至5，此技能失效至你下一次手牌数变化为1。`,
	xiaobai_zhuanfeng: "转锋",
	xiaobai_zhuanfeng_info:
			"出牌阶段开始时，你可选择获得或交给攻击范围内所有角色各一张牌。本阶段你下次造成伤害后执行另一项。",
	xiaobai_zhuanshu: "撰疏",
	xiaobai_zhuanshu_info:
			"你可以摸两张牌或弃置两张牌并展示之以视为使用一张基本牌，然后若这三者牌名均不同，则此技能失效至你执行另一项。",
	xiaobai_zhuanyu: "撰域",
	xiaobai_zhuanyu_info:
			"出牌阶段限一次，你可以展示牌堆「顶」八张牌，然后交换其中两张牌（至多重复四次），最后若你使这些牌相同花色均相邻，则你获得其中至多剩余交换次数张花色不同的牌，否则你将这些牌均置于牌堆「底」。",
	xiaobai_zhuizhu: "追舳",
	xiaobai_zhuizhu_info:
			`你使用【杀】指定目标后，可以将手牌调整至你的攻击范围，若目标体力值小于X或手牌数等于X（X为你本次摸牌或弃牌数），此【杀】不受次数限制，若两项均满足，你移动场上一张牌；你因此技能发动后，此技能失效直到你拒绝发动${get.poptip("xiaobai_xunlu")}。`,
	xiaobai_zhuwei: "著威",
	xiaobai_zhuwei_info:
			"当你使用牌指定一名其他角色为目标后，你可以令其交给你任意张牌，然后本回合内，其手牌数大于你时，你对其使用的牌无次数限制；小于你时，你对其使用的牌无效。",
	xiaobai_zhuyuan: "琢圆",
	xiaobai_zhuyuan_info:
			"锁定技，你的弃牌阶段改为弃置X²张牌（X为场上手牌数为4的角色数，不足全弃），直到下个你的回合开始时，当你的手牌数发生变化后，你将手牌数调整为4。",
	xiaobai_ziren: "眦刃",
	xiaobai_ziren_info:
			"你可以将三张牌当不可响应的【杀】使用，若类别均相同，你使用以此法转化的【杀】可额外指定任意名目标（无距离限制）。",
	xiaobai_ziyi: "恣逸",
	xiaobai_ziyi_info:
			`转换技，阳：你可以视为使用【酒】；阴：其他角色的出牌阶段，其可交给你至少一张牌，并令你发动${get.poptip("xiaobai_shendian")}，然后若你因${get.poptip("xiaobai_shendian")}摸牌数少于其交出牌数，你失去1点体力。`,
	xiaobai_ziyi_o: "恣逸",
	xiaobai_zouchu: "奏黜",
	xiaobai_zouchu_info:
			"出牌阶段限一次，你选择一名其他角色，然后将一张牌从下家向其传递：获得此牌的角色可以展示X张【杀】并对你依次使用以终止流程；若你选择的角色未如此做，你弃置此牌并弃置其X（X为此牌传递次数+1）张牌，视为对其使用一张【杀】。",
	xiaobai_zuangong: "攥功",
	xiaobai_zuangong_info:
			"准备阶段，你可以摸一张牌并与一名其他角色“协力”直到你下回合开始；“协力”成功后，出力更多的角色摸两张牌，然后出力更少的角色视为对出力更多的角色使用【推心置腹】。",
	xiaobai_zuocui: "佐榱",
	xiaobai_zuocui_info:
			`出牌阶段，你可以对一名手牌数与装备区牌数之差恰好为你本回合造成伤害量的角色造成1点伤害，然后其可以弃置一张♠牌并回复1点体力，令你选择一项：1.摸两张牌；2.获得其场上一张牌并转换${get.poptip("xiaobai_mozhuan")}至下一项。`,
	xiaobai_qianyi: "潜翊",
	xiaobai_qianyi_info:
			`出牌阶段开始时，你可视为使用一张无视距离的【推心置腹】，且可额外交给目标任意张牌。若其手牌数因此变为全场最多，你与其各摸一张牌，且其下个出牌阶段开始时亦可以对你发动${get.poptip("xiaobai_qianyi")}。`,
	xiaobai_siao: "肆傲",
	xiaobai_siao_info:
			"当你使用基本牌或普通锦囊牌时，你可以令此牌额外结算一次，然后此牌结算后，你令一名手牌数为全场最多的角色弃置一张牌，若其因此弃置了伤害牌，你失去1点体力且此技能本回合失效。",
	xiaobai_kuangwei: "匡危",
	xiaobai_kuangwei_info:
			"每回合结束时，你可选择一名其他角色，若本回合其进入过你的攻击范围，你可视为对其使用【顺手牵羊】，若本回合你离开过其的攻击范围，你可视为对其使用【杀】。",
	xiaobai_chaiwang: "侪望",
	xiaobai_chaiwang_info:
			"转换技，①手牌数与你相等的角色造成伤害后，可令你摸两张牌；②装备区牌数与你相等的角色使用牌后，你可移动其场上一张牌。若本技能触发的角色是你，则你可以改为视为使用【调虎离山】。",
}
