(function () {
  const lifts = [
    { id: 'squat', name: '深蹲', en: 'SQUAT', muscle: 'quads', subtitle: '下肢力量', muscles: ['quads','glutes','core'] },
    { id: 'bench', name: '卧推', en: 'BENCH PRESS', muscle: 'chest', subtitle: '上肢推力', muscles: ['chest','shoulders','triceps'] },
    { id: 'deadlift', name: '硬拉', en: 'DEADLIFT', muscle: 'hamstrings', subtitle: '后侧链力量', muscles: ['hamstrings','glutes','back','lowerback','upperback'] }
  ];
  const muscles = [
    {id:'chest',name:'胸部',side:'front',lift:'bench'}, {id:'shoulders',name:'肩部',side:'front',lift:'bench'},
    {id:'biceps',name:'肱二头肌',side:'front',lift:'deadlift'}, {id:'core',name:'核心',side:'front',lift:'squat'},
    {id:'quads',name:'股四头肌',side:'front',lift:'squat'}, {id:'back',name:'背阔肌',side:'back',lift:'deadlift'},
    {id:'upperback',name:'斜方肌 / 菱形肌区',side:'back',lift:'deadlift',note:'斜方肌覆盖颈后至胸椎中线；菱形肌位于其深层，示意区域并非独立表层轮廓。'},
    {id:'lowerback',name:'竖脊肌 / 腰背',side:'back',lift:'deadlift',note:'竖脊肌位于脊柱两侧，腰部中线为脊柱及筋膜区域，不是一整块肌肉。'},
    {id:'triceps',name:'肱三头肌',side:'back',lift:'bench'}, {id:'glutes',name:'臀部',side:'back',lift:'squat'},
    {id:'hamstrings',name:'腘绳肌',side:'back',lift:'deadlift'}, {id:'calves',name:'小腿',side:'back',lift:'squat'}
  ];
  const equipment = ['全部器械','杠铃','哑铃','自重','器械','绳索'];
  const rows = [
    ['squat','杠铃深蹲','Barbell squat','杠铃',['quads','glutes','core'],['足底稳定，吸气收紧躯干。','膝盖沿脚尖方向屈伸，下蹲到可控深度。','保持杠铃在足中部上方，平稳站起。'],'避免膝内扣与失控塌腰；使用安全杆。',['goblet','legpress']],
    ['bench','杠铃卧推','Barbell bench press','杠铃',['chest','triceps','shoulders'],['双脚稳定，肩胛后收下沉，握距舒适。','手腕叠在前臂上方，缓慢下放到胸部附近。','保持臀部接触卧推凳，平稳推起。'],'使用保护杆或保护者，不独自尝试极限重量。',['dbbench','pushup']],
    ['deadlift','传统硬拉','Conventional deadlift','杠铃',['hamstrings','glutes','back','core'],['杠铃靠近小腿，脚位约髋宽。','屈髋握杠，收紧背阔肌与腹部。','双脚推地，杠铃贴身上升，髋膝自然伸直。'],'避免猛拽起杠和顶端过度后仰。',['sumo','rdl']],
    ['goblet','高脚杯深蹲','Goblet squat','哑铃',['quads','glutes','core'],['双手将哑铃托在胸前。','足底稳定，膝盖朝脚尖方向下蹲。','在可控深度停稳后站起。'],'不要为了深度牺牲躯干稳定。',['legpress']],
    ['split','保加利亚分腿蹲','Split squat','哑铃',['quads','glutes'],['后脚放在低凳上，前脚踩稳。','缓慢下降，前腿承担主要负荷。','前脚推地站起，左右各完成目标次数。'],'每侧计次；失去平衡时改为普通分腿蹲。',['goblet']],
    ['legpress','腿举','Leg press','器械',['quads','glutes'],['腰背和臀部贴住靠垫。','缓慢屈膝，下降到骨盆仍稳定的深度。','推起平台，不强行锁死膝盖。'],'避免骨盆卷起和膝内扣。',['goblet']],
    ['dbbench','哑铃卧推','Dumbbell bench press','哑铃',['chest','triceps','shoulders'],['坐稳后将哑铃带到胸两侧。','肩胛稳定，前臂保持接近竖直。','平稳推起并控制下放。'],'轻重量起步，不向旁边抛哑铃。',['pushup']],
    ['pushup','俯卧撑','Push-up','自重',['chest','triceps','core'],['双手略宽于肩，身体保持直线。','屈肘下降到可控深度。','推起身体，腹部持续收紧。'],'需要时改为上斜俯卧撑，避免塌腰。',['dbbench']],
    ['lateral','哑铃侧平举','Lateral raise','哑铃',['shoulders'],['肘部微屈，哑铃置于身体两侧。','抬臂到舒适高度，手腕保持自然。','缓慢下放，躯干不摆动。'],'不要耸肩借力或追求过重负荷。',['facepull']],
    ['pressdown','绳索下压','Triceps pushdown','绳索',['triceps'],['上臂贴近身体，握住绳索。','保持肘部位置，向下伸肘。','控制回程至肘部自然弯曲。'],'避免肩部前后摆动。',['pushup']],
    ['rdl','罗马尼亚硬拉','Romanian deadlift','杠铃',['hamstrings','glutes','back'],['膝盖微屈，收紧腹部与背部。','髋部向后移，杠铃贴近腿部下降。','到后侧拉伸且背部稳定的位置后站起。'],'深度由髋活动度决定，不强求触地。',['db-rdl']],
    ['db-rdl','哑铃罗马尼亚硬拉','Dumbbell RDL','哑铃',['hamstrings','glutes'],['哑铃放在腿前，膝盖微屈。','髋向后推，哑铃贴近双腿下降。','保持背部稳定，用臀部带动站起。'],'不要弓背或把动作变成深蹲。',['bridge']],
    ['sumo','相扑硬拉','Sumo deadlift','杠铃',['glutes','quads','hamstrings'],['双脚宽站，脚尖适度外展。','双手在双腿内侧握杠，收紧躯干。','膝盖向脚尖方向打开，推地站起。'],'站距以髋部舒适、可控为准。',['deadlift']],
    ['curl-leg','俯卧腿弯举','Prone leg curl','器械',['hamstrings'],['俯卧贴稳，器械转轴与膝关节对齐，滚垫在小腿后下方。','稳定骨盆，屈膝拉动滚垫。','缓慢回程，保持张力。'],'避免挺腰借力。',['bridge']],
    ['row','胸托哑铃划船','Chest-supported row','哑铃',['back','biceps'],['俯卧在上斜凳上，胸部贴稳。','肘部向后拉，肩胛自然回收。','缓慢下放哑铃。'],'不仰头或用腰部甩动。',['pulldown']],
    ['pulldown','高位下拉','Lat pulldown','器械',['back','biceps'],['坐稳并固定大腿，握距舒适。','肘部向下拉，拉杆朝上胸靠近。','控制回程，肩部自然上旋。'],'不要颈后下拉或大幅后仰。',['row']],
    ['facepull','绳索面拉','Face pull','绳索',['back','shoulders'],['绳索设在面部附近高度。','拉向面部两侧，肘部自然打开。','控制还原，躯干不晃动。'],'用可控轻重量，不强行外旋。',['row']],
    ['curl','哑铃弯举','Dumbbell curl','哑铃',['biceps'],['自然站立，上臂贴近身体。','屈肘抬起哑铃，手腕稳定。','缓慢伸肘还原。'],'避免甩动躯干。',['row']],
    ['bridge','臀桥','Glute bridge','自重',['glutes','hamstrings'],['仰卧屈膝，双脚踩稳。','收紧腹部，抬髋到躯干与大腿成线。','短暂停留后控制下放。'],'不要以腰椎过伸代替伸髋。',['db-rdl']],
    ['calf','站姿提踵','Standing calf raise','自重',['calves'],['扶稳支撑物，前脚掌踩稳。','抬起脚跟，顶端短暂停留。','缓慢下放至舒适位置。'],'避免弹震；可先双腿后单腿。',[]],
    ['plank','平板支撑','Plank','自重',['core'],['前臂撑地，肘部在肩部下方。','头、躯干和骨盆保持自然直线。','保持呼吸，以姿势稳定为结束标准。'],'以秒计时，不憋气或塌腰。',['deadbug']],
    ['deadbug','死虫式','Dead bug','自重',['core'],['仰卧抬起四肢，腹部轻收。','交替伸展对侧手臂和腿。','在腰部稳定的范围内缓慢回收。'],'每侧计次，不为伸直而拱腰。',['plank']]
  ];
  rows.push(
    ['machine-press','坐姿器械推胸','Seated machine chest press','器械',['chest','triceps','shoulders'],['调节座椅，使握把约在胸部高度，肩背贴稳靠垫，双脚踩地。','手腕稳定，向前推动握把，不耸肩或抬离靠背。','推至舒适伸展，不猛锁肘；有控制地回到起点。'],'器械轨迹与标重各不相同；首次使用单独试重，不从卧推 PB 换算。',['dbbench','pushup','cable-fly']],
    ['weighted-bridge','杠铃负重臀桥','Weighted barbell glute bridge','杠铃',['glutes','hamstrings'],['仰卧地垫，肩背与头部接地，双脚踩稳；带护垫杠铃横放髋部，双手固定。','收腹抬髋，脚掌与肩背保持接地，杠铃随骨盆上升。','抬至肩、髋、膝近一直线，控制回落。'],'与靠凳臀推不同，肩背始终在地面；不要拱腰顶杠。装卸杠铃需留出安全空间。',['bridge','hip-thrust']],
    ['front-squat','前蹲','Front squat','杠铃',['quads','glutes','core'],['杠铃置于肩前，抬肘形成稳定支架。','足底踩稳，膝盖沿脚尖方向下蹲。','躯干稳定站起，保持抬肘。'],'勿用手腕独自承重；使用安全杆。',['goblet']],
    ['pause-squat','暂停深蹲','Paused squat','杠铃',['quads','glutes','core'],['上背架杠，吸气收紧躯干。','下蹲到可控深度，停约两秒，保持张力。','足底推地平稳站起。'],'暂停不放松腹部；不借底部反弹。',['squat']],
    ['tempo-squat','慢下放深蹲','Tempo squat','杠铃',['quads','glutes','core'],['稳定架杠并收紧躯干。','约三秒缓慢下蹲，足底均匀受力。','到可控深度后平稳站起。'],'控制速度优先于重量。',['goblet']],
    ['reverse-lunge','反向弓步蹲','Reverse lunge','哑铃',['quads','glutes'],['双手持铃，自然站立。','一脚向后迈步，前脚保持踩稳。','前腿推地回到站立，换侧。'],'每侧计次；不靠后脚猛推。',['split']],
    ['step-up','登阶','Step-up','哑铃',['quads','glutes'],['选择稳固且高度可控的台阶。','一脚完整踩台，前腿发力上台。','缓慢下台后换侧。'],'避免后腿蹬地借力；先徒手确认平衡。',['reverse-lunge']],
    ['leg-extension','腿屈伸','Leg extension','器械',['quads'],['膝关节对准器械转轴，靠背调稳。','伸膝抬起滚垫，骨盆保持贴座。','控制弯膝回程。'],'不弹起重块、不猛锁膝。',['legpress']],
    ['hip-thrust','杠铃臀推','Barbell hip thrust','杠铃',['glutes','hamstrings'],['肩胛下沿靠稳凳边，带垫杠铃放髋部。','脚掌踩稳，收腹抬髋。','顶端小腿接近竖直，控制下落。'],'不以后仰挺腰代替伸髋。',['bridge']],
    ['back-extension','45° 背伸','45-degree back extension','自重',['glutes','hamstrings','lowerback'],['大腿贴垫，髋折叠位置留出活动空间，脚踝固定。','髋向后折叠，躯干保持可控。','伸髋至身体成线即停止。'],'不追求顶端过伸；腰痛时不安排。',['bridge']],
    ['pause-bench','暂停卧推','Paused bench press','杠铃',['chest','triceps','shoulders'],['脚掌踩稳，肩背与臀部贴凳。','横向杠铃下降至胸前，轻停一秒保持张力。','平稳推起，腕肘对齐。'],'须有安全杆或保护者；不压胸反弹。',['bench']],
    ['close-bench','窄握卧推','Close-grip bench press','杠铃',['triceps','chest','shoulders'],['握距约肩宽，肩背贴凳。','肘自然靠近躯干，杠铃下降至胸前。','保持手腕稳定推起。'],'不是双手并拢；使用保护。',['pressdown']],
    ['incline-dbbench','上斜哑铃卧推','Incline dumbbell press','哑铃',['chest','shoulders','triceps'],['凳面调为约三十度，背部贴稳。','哑铃置于胸部两侧，前臂接近竖直。','向上推起后控制下放。'],'不靠腰部过度拱起完成。',['dbbench']],
    ['db-press','坐姿哑铃推举','Seated dumbbell shoulder press','哑铃',['shoulders','triceps'],['坐在有靠背的凳上，双脚踩稳。','哑铃从肩侧向上推起。','控制回到舒适深度。'],'避免腰椎过伸，不强压肩部幅度。',['lateral']],
    ['cable-fly','绳索夹胸','Cable chest fly','绳索',['chest','shoulders'],['滑轮约胸高，分腿站稳。','肘保持微屈，双臂在胸前合拢。','控制向两侧打开。'],'不将肩部拉至疼痛位置。',['pushup']],
    ['overhead-triceps','绳索过顶臂屈伸','Overhead cable triceps extension','绳索',['triceps'],['背对低滑轮，双手将绳索带到头后。','上臂稳定向上，伸肘。','控制屈肘回到头后。'],'不摆动腰背借力。',['pressdown']],
    ['incline-pushup','上斜俯卧撑','Incline push-up','自重',['chest','triceps','core'],['双手撑在稳定高台上。','身体成直线下降，胸部接近台边。','推起至肘伸直但不猛锁。'],'台面越高越容易；不塌腰。',['pushup']],
    ['cable-row','坐姿绳索划船','Seated cable row','绳索',['back','upperback','biceps'],['坐稳脚撑，躯干保持自然。','肘向后拉，握把接近腹部。','控制手臂伸长，躯干不甩动。'],'不以腰背后仰代替拉动。',['row']],
    ['barbell-row','杠铃划船','Bent-over barbell row','杠铃',['back','upperback','biceps','lowerback'],['屈髋俯身，腹部收紧，膝微屈。','杠铃拉向下胸或上腹。','控制下放，躯干角度稳定。'],'腰背负担较高，重硬拉后不默认叠加。',['row']],
    ['onearm-row','单臂哑铃划船','One-arm supported dumbbell row','哑铃',['back','upperback','biceps'],['一手和同侧膝支撑在凳上，另一脚踩稳。','持铃侧肘向髋部拉。','缓慢下放后换侧。'],'每侧计次；不扭腰或耸肩。',['row']],
    ['assisted-pullup','辅助引体向上','Assisted pull-up','器械',['back','biceps','upperback'],['设置助力，膝盖或脚放在助力垫。','肘向下拉，身体上升。','控制下降至舒适伸展。'],'助力重量越大越容易；不作普通负重换算。',['pulldown']],
    ['reverse-fly','反向飞鸟','Chest-supported reverse fly','哑铃',['upperback','shoulders'],['胸部贴住上斜凳，双臂自然下垂。','肘微屈向两侧展开。','缓慢收回，不抬胸。'],'选择能稳定控制的负荷。',['facepull']],
    ['hammer-curl','锤式弯举','Hammer curl','哑铃',['biceps'],['手心相对握铃，上臂贴近身体。','屈肘抬铃，保持中立握法。','缓慢下放。'],'不甩动身体或折腕。',['curl']],
    ['side-plank','侧平板支撑','Side plank','自重',['core'],['侧卧，肘放在肩下，双脚叠放或前后错开。','抬髋使头肩髋脚保持一线。','持续呼吸并计时，两侧分别完成。'],'不能稳定时改为屈膝支撑。',['deadbug']],
    ['bird-dog','鸟狗式','Bird dog','自重',['core','glutes','lowerback'],['四点跪姿，手在肩下、膝在髋下。','对侧手和腿缓慢伸长。','保持骨盆稳定后收回、换侧。'],'每侧计次，不抬腿到腰部过伸。',['deadbug']],
    ['pallof','Pallof 抗旋转推','Pallof press','绳索',['core'],['侧对胸高滑轮，双手持握把于胸前。','向前伸臂，抵抗绳索将身体拉转。','控制收回后换侧。'],'每侧计次；身体保持朝前，不跟随旋转。',['side-plank']],
    ['reverse-crunch','反向卷腹','Reverse crunch','自重',['core'],['仰卧屈髋屈膝，双臂放体侧。','缓慢将骨盆卷离地面。','控制回落，不甩腿。'],'动作幅度小，勿用颈部或惯性发力。',['deadbug']],
    ['suitcase-hold','单侧负重静态站立','Suitcase hold','哑铃',['core'],['一手持哑铃，双脚与髋同宽。','保持肩髋水平，站直呼吸并计时。','放下哑铃，换另一侧。'],'不向负重侧倾斜；每侧计时。',['side-plank']],
    ['seated-calf','坐姿提踵','Seated calf raise','器械',['calves'],['前脚掌踩平台，大腿贴住压垫。','抬起脚跟至可控高度。','缓慢下放。'],'不弹震，调整压垫避免膝部不适。',['calf']],
    ['single-calf','单腿提踵','Single-leg calf raise','自重',['calves'],['单脚站稳，一手扶固定物。','抬起支撑脚脚跟。','缓慢下降，换侧。'],'每侧计次，先保证平衡。',['calf']]
  );
  // Curated substitutions retain a related training role, not just a shared muscle.
  const extraAlternatives={bench:['machine-press'], 'cable-fly':['machine-press'], pushup:['machine-press'], bridge:['weighted-bridge','hip-thrust'], 'hip-thrust':['weighted-bridge'], 'db-rdl':['weighted-bridge'], 'curl-leg':['weighted-bridge'], plank:['pallof','suitcase-hold'],deadbug:['pallof','suitcase-hold'],'side-plank':['pallof','suitcase-hold'],'bird-dog':['pallof','suitcase-hold'],'reverse-crunch':['pallof'],pallof:['suitcase-hold','deadbug'],'suitcase-hold':['pallof'],calf:['seated-calf'],'single-calf':['seated-calf'],'incline-pushup':['dbbench'],dbbench:['cable-fly','machine-press']};
  for(const row of rows)row[7]=[...new Set([...row[7],...(extraAlternatives[row[0]]||[])])];
  const groups={squat:['squat','goblet','split','legpress','front-squat','pause-squat','tempo-squat','reverse-lunge','step-up','leg-extension'],hinge:['deadlift','sumo','rdl','db-rdl','bridge','curl-leg','hip-thrust','back-extension'],push:['bench','dbbench','pushup','lateral','pressdown','pause-bench','close-bench','incline-dbbench','db-press','cable-fly','overhead-triceps','incline-pushup'],pull:['row','pulldown','facepull','curl','cable-row','barbell-row','onearm-row','assisted-pullup','reverse-fly','hammer-curl'],core:['plank','deadbug','calf','side-plank','bird-dog','pallof','reverse-crunch','suitcase-hold','seated-calf','single-calf']};
  const additions = {
    squat: [
      ['hack-squat','哈克深蹲','Hack squat','器械',['quads','glutes'],['背部和双肩贴住滑座，双脚完整踩在踏板上。','沿导轨屈髋屈膝，膝盖朝脚尖方向移动。','在骨盆贴垫的深度停稳，推踏板回到站姿。'],'先确认挡位与安全扣；器械仍有肩背承重。',[]],
      ['belt-squat','腰带深蹲','Belt squat','器械',['quads','glutes'],['腰带稳定扣在髋部，连接点在双脚之间。','双脚踩稳，控制髋和膝向下。','从足底推起，站稳后再操作回架。'],'先确认腰带和挂钩，手扶把手仅用于平衡。',[]],
      ['smith-squat','史密斯深蹲','Smith machine squat','器械',['quads','glutes','core'],['把横杠架在上背，调好安全挡位。','双脚放在能沿固定轨迹稳定下蹲的位置。','保持全脚掌受力，起身后挂回横杠。'],'记录该机的加片或标重；不要套用自由杠负荷。',[]],
      ['single-leg-press','单腿腿举','Single-leg press','器械',['quads','glutes'],['按器械说明放置工作脚，骨盆和背部贴垫。','控制屈膝，保持工作脚全脚掌踩实。','推回但不猛锁膝，停稳后换侧。'],'仅使用支持单腿训练的机型，非工作脚离开滑轨。',[]],
      ['db-front-squat','双哑铃前蹲','Dumbbell front squat','哑铃',['quads','glutes','core'],['双铃放在肩前，两肘自然朝前。','足底踩稳，屈髋屈膝至可控深度。','保持哑铃支撑位置，平稳站起。'],'每只哑铃分别计重；别用手腕顶住下坠的哑铃。',[]],
      ['bodyweight-split-squat','自重分腿蹲','Bodyweight split squat','自重',['quads','glutes'],['前后分腿站稳，前脚掌踩实，后脚用脚尖支撑。','保持原站距，两膝弯曲、身体向下降低。','前脚推地回到原站姿，完成后换边。'],'先找到稳定站距；后膝不撞地。',[]]
    ],
    hinge: [
      ['trap-bar-deadlift','陷阱杠硬拉','Trap bar deadlift','杠铃',['glutes','hamstrings','quads','core','lowerback'],['站入六角杠中央，屈髋屈膝握两侧把手。','双脚推地，髋膝一起伸展，把手留在身体两侧。','站直即止，屈髋屈膝沿原路落地。'],'单独记录六角杠总重与把手高度。',[]],
      ['smith-rdl','史密斯罗马尼亚硬拉','Smith machine Romanian deadlift','器械',['hamstrings','glutes','lowerback'],['正握横杠，杠在腿前，膝盖微屈。','保持膝角大致稳定，髋后移，杠沿导轨贴近腿下降。','在能维持躯干控制的深度停稳，伸髋回到站姿。'],'使用挡位，深度不必触地；腰背负担较高。',[]],
      ['machine-hip-thrust','器械臀推','Machine hip thrust','器械',['glutes','hamstrings'],['上背贴垫，双脚踩平台，压垫横跨髋部。','脚掌发力抬髋，保持肋骨和骨盆稳定。','髋伸到躯干与大腿接近成线，控制回落。'],'确认压垫锁好；避免用腰椎过伸顶起压垫。',[]],
      ['seated-leg-curl','坐姿腿弯举','Seated leg curl','器械',['hamstrings'],['膝部对准转轴，固定大腿，滚垫在小腿后侧。','保持坐姿，以屈膝带动滚垫向座椅下方移动。','在可控的屈膝终点停稳，慢慢伸膝回程。'],'骨盆不要抬离座椅；换机型重新确认标重。',[]],
      ['cable-leg-curl','绳索腿弯举','Standing cable leg curl','绳索',['hamstrings'],['踝带接低滑轮，面向器械，一手扶稳。','工作腿大腿保持稳定，屈膝向后抬起脚跟。','控制伸膝回到起点，换另一侧。'],'绳索保持清晰路径；不靠向后摆髋拉动绳索。',[]],
      ['cable-pull-through','绳索胯下拉','Cable pull-through','绳索',['glutes','hamstrings','core'],['背向低滑轮，双手从两腿之间握绳。','膝微屈、髋后移，让绳索沿胯下路径移动。','伸髋站直，手臂自然垂下，控制回程。'],'保持脚下稳定；不要主动抬臂或顶端后仰。',[]]
    ],
    push: [
      ['incline-machine-press','上斜器械推胸','Incline machine chest press','器械',['chest','shoulders','triceps'],['调好靠垫和座高，握把在上胸附近。','保持肩背和脚掌支撑，沿器械轨迹向上前方推。','推至舒适伸展，再慢慢回到起点。'],'确认握把回程余量；记录所用机器和标重。',[]],
      ['smith-bench','史密斯卧推','Smith machine bench press','器械',['chest','triceps','shoulders'],['将平凳摆在横杠下，先空杠确认轨迹和安全挡位。','肩背臀部贴凳，屈肘将横杠控制到胸前。','前臂稳定推起，结束后确认挂牢。'],'以该机的重量计量；测试重负荷需有保护。',[]],
      ['pec-deck','蝴蝶机夹胸','Pec deck fly','器械',['chest','shoulders'],['背贴靠垫，握把约在胸肩高度，肘轻屈。','保持肘角，双臂像抱球一样向胸前合拢。','控制展开，回到肩部舒适的范围。'],'先调起始挡位，别强拉到背后。',[]],
      ['machine-shoulder-press','坐姿器械肩推','Seated machine shoulder press','器械',['shoulders','triceps'],['坐稳靠背，使握把接近肩侧。','前臂沿推举方向稳定发力，将握把推起。','控制回落到肩部舒适的位置。'],'臀部与背部保持支撑，避免拱腰借力。',[]],
      ['db-floor-press','哑铃地板卧推','Dumbbell floor press','哑铃',['chest','triceps','shoulders'],['仰卧地板，屈膝踩实，双铃握在胸部两侧。','上臂轻触地面后，保持手腕和前臂稳定向上推。','推至可控伸展再缓慢下降。'],'控制上臂触地，避免弹起；每只哑铃计重。',[]],
      ['cable-lateral-raise','绳索侧平举','Single-arm cable lateral raise','绳索',['shoulders'],['侧对低滑轮，远侧手握把，手肘轻屈。','将上臂向侧面抬至舒适高度，躯干保持稳定。','慢慢放下，换侧完成。'],'不耸肩或靠身体摆动带起握把。',[]],
      ['assisted-dip','器械助力双杠臂屈伸','Assisted dip','器械',['triceps','chest','shoulders'],['握住平行把手，双膝稳定放在助力垫上。','屈肘控制身体下沉，肩部停在舒适范围。','伸肘回到上方，结束时按器械说明离开踏板。'],'助力越大越容易；先用足够助力，避免肩部下沉过深。',[]]
    ],
    pull: [
      ['machine-chest-supported-row','胸托器械划船','Chest-supported machine row','器械',['back','upperback','biceps'],['调节座椅与胸垫，胸部贴稳，脚掌支撑。','屈肘向后拉，握把靠近肋部。','保持胸部贴垫，控制伸臂回程。'],'座椅和握距随机型调整；不靠后仰拉动。',[]],
      ['reverse-pec-deck','反向蝴蝶机','Reverse pec deck','器械',['shoulders','upperback'],['面向机器，胸部贴垫，双手持握把，肘轻屈。','保持肘角，双臂向身体两侧展开。','控制还原，不让重块撞击。'],'不把展开动作变成屈肘划船；肩部不适时缩小幅度。',[]],
      ['pull-up','引体向上','Pull-up','自重',['back','biceps','upperback'],['正握固定横杠，先建立稳定悬垂。','肘向下拉，身体平稳上升。','到可控高度后慢慢下放。'],'避免甩腿借力；用稳定踏台进入和退出。',[]],
      ['straight-arm-pulldown','绳索直臂下拉','Straight-arm cable pulldown','绳索',['back','core'],['面向高滑轮，握短杆，肘保持轻微弯曲。','以肩关节带动短杆向大腿前方移动。','稳定躯干，慢慢控制短杆回到前上方。'],'维持肘角，避免变成伸肘下压。',[]],
      ['one-arm-cable-row','单臂绳索划船','One-arm seated cable row','绳索',['back','upperback','biceps','core'],['坐稳，双脚支撑，单手持低位握把。','保持肩髋朝前，肘向后拉向同侧肋部。','控制伸臂回程，换另一侧。'],'每侧计次，避免扭腰换取活动幅度。',[]],
      ['cable-curl','绳索弯举','Cable biceps curl','绳索',['biceps'],['面向低滑轮，双手掌心向上握短杆。','上臂靠近身体，以屈肘抬起握把。','缓慢下放并保持手腕稳定。'],'避免肩膀前摆或借腰后仰。',[]]
    ],
    core: [
      ['cable-crunch','绳索卷腹','Kneeling cable crunch','绳索',['core'],['面向高滑轮跪稳，双手持绳靠近头侧。','髋部保持稳定，肋骨向骨盆卷近。','控制躯干回到有张力的位置。'],'别用手臂下压绳索或前后移动骨盆。',[]],
      ['machine-crunch','器械卷腹','Seated machine crunch','器械',['core'],['坐稳、固定双脚，调整肩部支撑。','肋骨向骨盆卷近，带动器械转动。','控制回到起始位置。'],'使用能控制的范围；不猛拽握把。',[]],
      ['machine-standing-calf','站姿器械提踵','Standing machine calf raise','器械',['calves'],['肩部贴垫，前脚掌踩在踏板上，脚跟悬空。','膝角稳定，向上抬起脚跟。','缓慢降至可控深度，前脚掌保持支撑。'],'不屈膝弹起；上下机前核对挡位。',[]]
    ]
  };
  const extraIds = Object.values(additions).flat().map(row=>row[0]);
  for(const [group,newRows] of Object.entries(additions)) {
    rows.push(...newRows);
    groups[group].push(...newRows.map(row=>row[0]));
  }
  const timed=['plank','side-plank','suitcase-hold'];
  groups.hinge.push('weighted-bridge');
  groups.push.push('machine-press');
  const unilateral=['split','reverse-lunge','step-up','onearm-row','deadbug','bird-dog','pallof','single-calf','side-plank','suitcase-hold','single-leg-press','bodyweight-split-squat','cable-leg-curl','cable-lateral-raise','one-arm-cable-row'];
  const isolation=['leg-extension','curl-leg','lateral','pressdown','overhead-triceps','cable-fly','reverse-fly','curl','hammer-curl','calf','seated-calf','single-calf','seated-leg-curl','cable-leg-curl','pec-deck','cable-lateral-raise','reverse-pec-deck','straight-arm-pulldown','cable-curl','cable-crunch','machine-crunch','machine-standing-calf'];
  const highBack=['squat','front-squat','pause-squat','tempo-squat','deadlift','sumo','rdl','db-rdl','barbell-row','trap-bar-deadlift','smith-rdl','smith-squat','hack-squat'];
  const patterns = {
    squat: ['双腿膝主导','squat goblet legpress front-squat pause-squat tempo-squat hack-squat belt-squat smith-squat db-front-squat'],
    unilateral: ['单腿膝主导','split reverse-lunge step-up single-leg-press bodyweight-split-squat'],
    'knee-extension': ['伸膝','leg-extension'],
    hinge: ['髋铰链','deadlift sumo rdl db-rdl back-extension trap-bar-deadlift smith-rdl cable-pull-through'],
    'hip-extension': ['臀桥与髋伸','bridge weighted-bridge hip-thrust machine-hip-thrust'],
    'leg-curl': ['屈膝','curl-leg seated-leg-curl cable-leg-curl'],
    'flat-press': ['水平推','bench dbbench pushup pause-bench close-bench incline-pushup machine-press smith-bench db-floor-press'],
    'incline-press': ['上斜推','incline-dbbench incline-machine-press'],
    'overhead-press': ['过顶推','db-press machine-shoulder-press'],
    'fly': ['水平内收','cable-fly pec-deck'],
    'elbow-extension': ['伸肘','pressdown overhead-triceps'],
    dip: ['双杠支撑推','assisted-dip'],
    lateral: ['肩外展','lateral cable-lateral-raise'],
    row: ['水平拉','row cable-row barbell-row onearm-row machine-chest-supported-row one-arm-cable-row'],
    pulldown: ['垂直拉','pulldown assisted-pullup pull-up'],
    'shoulder-extension': ['直臂肩伸','straight-arm-pulldown'],
    'rear-fly': ['后束与肩胛控制','facepull reverse-fly reverse-pec-deck'],
    curl: ['屈肘','curl hammer-curl cable-curl'],
    brace: ['抗伸展','plank deadbug bird-dog'],
    'anti-rotation': ['抗旋转','pallof'],
    'lateral-brace': ['抗侧屈','side-plank suitcase-hold'],
    crunch: ['躯干屈曲','reverse-crunch cable-crunch machine-crunch'],
    calf: ['踝跖屈','calf seated-calf single-calf machine-standing-calf']
  };
  const familyById = new Map(Object.entries(patterns).flatMap(([key,[,ids]])=>ids.split(' ').map(id=>[id,key])));
  const kit = {
    'straight-bar':'直杆杠铃','trap-bar':'陷阱杠','rack':'深蹲架 / 卧推架','flat-bench':'平凳','incline-bench':'可调斜凳',
    'step':'稳固踏台','pull-up-bar':'固定引体杆','back-extension-bench':'背伸凳','ankle-strap':'绳索踝带',
    'leg-press':'腿举机','hack-squat':'哈克深蹲机','belt-squat':'腰带深蹲机','smith':'史密斯机',
    'leg-extension':'腿屈伸机','lying-curl':'俯卧腿弯举机','seated-curl':'坐姿腿弯举机','hip-thrust':'臀推机',
    'chest-press':'平推胸机','incline-chest-press':'上斜推胸机','shoulder-press':'肩推机','pec-deck':'夹胸机',
    'reverse-fly':'反向飞鸟机','row':'胸托划船机','lat-pulldown':'高位下拉机','assisted-pull-up':'辅助引体机',
    'assisted-dip':'助力双杠机','seated-calf':'坐姿提踵机','standing-calf':'站姿提踵机','ab-crunch':'卷腹机'
  };
  const required = {
    squat:['straight-bar','rack'],bench:['straight-bar','rack','flat-bench'],deadlift:['straight-bar'],
    'front-squat':['straight-bar','rack'],'pause-squat':['straight-bar','rack'],'tempo-squat':['straight-bar','rack'],
    'pause-bench':['straight-bar','rack','flat-bench'],'close-bench':['straight-bar','rack','flat-bench'],
    rdl:['straight-bar'],sumo:['straight-bar'],'barbell-row':['straight-bar'],'weighted-bridge':['straight-bar'],
    'hip-thrust':['straight-bar','flat-bench'],'trap-bar-deadlift':['trap-bar'],
    split:['flat-bench'],dbbench:['flat-bench'],row:['incline-bench'],'onearm-row':['flat-bench'],
    'incline-dbbench':['incline-bench'],'db-press':['incline-bench'],'reverse-fly':['incline-bench'],
    'step-up':['step'],'incline-pushup':['step'],'back-extension':['back-extension-bench'],'pull-up':['pull-up-bar'],
    legpress:['leg-press'],'single-leg-press':['leg-press'],'hack-squat':['hack-squat'],'belt-squat':['belt-squat'],
    'smith-squat':['smith'],'smith-rdl':['smith'],'smith-bench':['smith','flat-bench'],
    'leg-extension':['leg-extension'],'curl-leg':['lying-curl'],'seated-leg-curl':['seated-curl'],'cable-leg-curl':['ankle-strap'],
    'machine-hip-thrust':['hip-thrust'],'machine-press':['chest-press'],'incline-machine-press':['incline-chest-press'],
    'machine-shoulder-press':['shoulder-press'],'pec-deck':['pec-deck'],'reverse-pec-deck':['reverse-fly'],
    'machine-chest-supported-row':['row'],pulldown:['lat-pulldown'],'assisted-pullup':['assisted-pull-up'],
    'assisted-dip':['assisted-dip'],'seated-calf':['seated-calf'],'machine-standing-calf':['standing-calf'],'machine-crunch':['ab-crunch']
  };
  const aliases = {
    bench:['平板卧推','平板杠铃卧推'],rdl:['RDL','直腿硬拉'],'db-rdl':['哑铃 RDL'],split:['保加利亚蹲','后脚抬高分腿蹲'],
    legpress:['蹬腿','倒蹬','双腿腿举'],'curl-leg':['俯卧腿屈弯','卧姿腿弯举'],row:['胸托划船','胸部支撑哑铃划船'],
    'hack-squat':['哈克蹲','哈克机深蹲'],'belt-squat':['腰带蹲','髋带深蹲'],'smith-squat':['史密斯机深蹲'],
    'single-leg-press':['单腿倒蹬'],'db-front-squat':['哑铃前置深蹲'],'bodyweight-split-squat':['徒手分腿蹲'],
    'trap-bar-deadlift':['六角杠硬拉','Hex bar deadlift'],'smith-rdl':['史密斯RDL'],'machine-hip-thrust':['臀推机'],
    'seated-leg-curl':['坐姿屈膝','坐姿屈腿'],'cable-leg-curl':['龙门架腿弯举'],'cable-pull-through':['绳索拉臀'],
    'incline-machine-press':['上斜推胸机'],'smith-bench':['史密斯机卧推'],'pec-deck':['坐姿夹胸','夹胸机'],
    'machine-shoulder-press':['推肩机'],'db-floor-press':['哑铃地板推'],'cable-lateral-raise':['龙门架侧平举'],
    'assisted-dip':['助力双杠','辅助双杠臂屈伸'],'machine-chest-supported-row':['胸托划船','器械胸托划船'],
    'reverse-pec-deck':['后束飞鸟机','反向飞鸟机'],'pull-up':['正握引体'],'straight-arm-pulldown':['直臂下压'],
    'one-arm-cable-row':['单臂低位划船'],'cable-curl':['龙门架弯举'],'cable-crunch':['跪姿绳索卷腹'],
    'machine-crunch':['卷腹机'],'machine-standing-calf':['提踵机','器械站姿提踵']
  };
  const purposes={split:'补充单侧下肢训练，观察两侧控制，不额外叠加轴向杠铃负荷','curl-leg':'通过屈膝训练腘绳肌，补充主项髋伸之外的功能',pallof:'训练抵抗旋转时的躯干控制','leg-extension':'补充股四头肌训练，减少额外腰背承重',row:'胸部支撑下训练上背与背阔肌，减少腰背静态承重','side-plank':'训练侧向躯干稳定，不追求大重量',dbbench:'补充推类工作量，左右独立控制；不从杠铃卧推重量直接换算',pressdown:'补充伸肘训练，不再增加整套复合推举',pulldown:'补充背阔肌与垂直拉动训练，避免重硬拉后的俯身承重',deadbug:'训练肢体运动时维持躯干稳定，以控制而非负重为目标'};
  const exercises=rows.map(([id,name,en,equipment,muscles,steps,caution,alternatives])=>{
    const group=Object.keys(groups).find(g=>groups[g].includes(id));
    const bodyweight=equipment==='自重',staticHold=timed.includes(id),perSide=unilateral.includes(id);
    const loadConvention=['assisted-pullup','assisted-dip'].includes(id)?'assistance':bodyweight?'bodyweight':equipment==='杠铃'?'barbell-total':equipment==='哑铃'?(id==='goblet'||id==='suitcase-hold'||id==='onearm-row'?'single-implement':'per-hand'):'machine-stack';
    const weightUnit={assistance:'助力 kg',bodyweight:'自重 / 难度','barbell-total':'杠铃总重 kg','single-implement':'一只哑铃 kg','per-hand':'每只哑铃 kg','machine-stack':'器械标重 kg'}[loadConvention];
    const family=familyById.get(id),extraIndex=extraIds.indexOf(id);
    const pack=extraIndex<0?'media-'+group:extraIndex<14?'media-extra-a':'media-extra-b';
    return {id,name,en,equipment,muscles,primaryMuscles:muscles.slice(0,2),secondaryMuscles:muscles.slice(2),steps,caution,alternatives,group,unit:staticHold?'秒':perSide?'次/侧':'次',weightUnit,loadConvention,measurement:{kind:staticHold?'duration':'reps',perSide},family,movementPattern:patterns[family][0],requiredKit:required[id]||[],aliases:aliases[id]||[],difficulty:['front-squat','barbell-row','trap-bar-deadlift','smith-rdl','pull-up'].includes(id)?'进阶':'基础',roles:lifts.some(l=>l.id===id)?['主项']:['辅助',...(group==='core'?['控制']:[])],fatigueTags:highBack.includes(id)?['腰背承重']:['低腰背负担'],isolation:isolation.includes(id),purpose:purposes[id]||('以'+patterns[family][0]+'补充'+muscles.slice(0,2).map(m=>musclesLookup(m)).join('、')+'训练'),commonErrors:[caution],alternativeCondition:'器械可用、动作可控并符合当天恢复条件时可替换。换动作后重新确认重量。',media:{status:'pending',source:'original-imagegen',pack,path:'/'+pack+'/assets/'+id+'.jpg',phases:staticHold?['建立姿势','保持姿势']:['起始姿势','关键位置','结束姿势'],reference:'https://musclewiki.com/exercises/'+(group==='hinge'?'lowerback':group==='push'?'chest':group==='pull'?'lats':group==='core'?'abdominals':'quads')}};
  });
  function musclesLookup(id){return muscles.find(m=>m.id===id)?.name||id;}
  for(const e of exercises){if(['row','facepull','deadlift','sumo'].includes(e.id))e.muscles.push('upperback');if(['deadlift','sumo','rdl','db-rdl','squat'].includes(e.id))e.muscles.push('lowerback');}
  const primary={squat:['quads','glutes'],bench:['chest'],deadlift:['glutes','hamstrings'],row:['back','upperback'],pulldown:['back'],facepull:['upperback','shoulders'],dbbench:['chest'],pushup:['chest'],sumo:['glutes','quads'],'cable-row':['back','upperback'],'barbell-row':['back','upperback'],'onearm-row':['back','upperback'],'assisted-pullup':['back'],'incline-dbbench':['chest'],'db-press':['shoulders'],'cable-fly':['chest'],'pause-bench':['chest'],'close-bench':['triceps','chest'],'incline-pushup':['chest'],'back-extension':['glutes','hamstrings']};
  const phaseCues={
    'hack-squat':["肩背贴垫，双脚踩稳踏板。","沿导轨下降，膝盖与脚尖方向一致。","在足跟贴板、骨盆稳定的深度停下，再推起。"],
    'belt-squat':["腰带扣稳，双脚踩板，先取出器械安全扣。","屈髋屈膝下沉，保持腰带和拉索居中。","保持脚掌支撑，受控推地回站。"],
    'smith-squat':["横杠承托在肩背，先调好安全档位。","屈髋屈膝下降，杠铃沿导轨移动。","脚跟保持接地，蹲至可控深度后推起。"],
    'single-leg-press':["工作脚踩稳踏板，另一腿远离移动部件。","控制踏板靠近身体，膝盖顺着脚尖方向。","骨盆贴垫，在可控深度停住，再伸膝推回。"],
    'db-front-squat':["双铃架于肩前，脚掌踩实。","髋膝同时屈曲，保持双铃位置。","从可控深度推起，避免足跟抬离地面。"],
    'bodyweight-split-squat':["前后站稳，前脚全脚掌着地，后脚跟抬起。","向下屈膝，双脚站位保持不变。","后膝接近地面即止，用前腿推起，再换侧。"],
    'trap-bar-deadlift':["站在框内握住两侧把手，髋膝屈曲，躯干收紧。","用脚推地，髋膝协同伸展，手臂保持长直。","站稳即止，再沿原轨迹控制下放。"],
    'smith-rdl':["站稳，双手持导轨上的横杠，膝微屈。","髋部后移，横杠贴近大腿下行。","到可控牵拉位置即停，再伸髋起身。"],
    'machine-hip-thrust':["上背有支撑，双脚踩地，负荷垫稳住髋部。","用双脚推地，臀部逐步抬起。","伸髋至躯干与大腿接近成线，控制回落。"],
    'seated-leg-curl':["膝与器械转轴大致对齐，固定大腿与踝垫。","保持大腿贴垫，屈膝带动滚垫。","到可控终点后慢慢伸膝回去。"],
    'cable-leg-curl':["工作侧扣好踝带，站稳并抓扶手。","保持大腿稳定，脚跟向后上方移动。","屈膝至可控范围，再缓慢伸膝换侧。"],
    'cable-pull-through':["背向滑轮，双手在腿间握绳，站稳。","沿绳索方向后移髋部，手臂保持自然伸直。","伸髋回到站立，避免后仰。"],
    'incline-machine-press':["调好座椅，背贴靠垫，握把在上胸附近。","沿器械轨迹向前上方推，肩背保持稳定。","到可控伸展位置后，沿原轨迹缓慢回到起点。"],
    'smith-bench':["双脚踏地，肩背与臀部贴凳，空杠确认安全挡位。","沿导轨控制下放，手腕与前臂保持稳定。","横杠接近胸肌下缘时停住，然后平稳上推。"],
    'pec-deck':["背靠稳，以舒适幅度打开双臂，肘微屈。","保持肘角，胸部发力向前合拢。","在两手接近时停住，然后缓慢展开。"],
    'machine-shoulder-press':["凳面支撑臀部，靠背支撑躯干，握把位于肩侧。","上推握把，避免腰部拱起。","平稳伸展，再缓慢放回。"],
    'db-floor-press':["双脚踏地，上臂轻触地面，哑铃位于胸旁。","保持手腕稳固，将哑铃向上推。","在胸部上方稳定哑铃，不直接碰撞，控制下放。"],
    'cable-lateral-raise':["远侧手握低滑轮把手，手臂靠体侧。","保持肘轻屈，抬起上臂。","到舒适肩高即停，缓慢下放换侧。"],
    'assisted-dip':["抓稳平行扶手，双膝落在助力垫上。","屈肘控制下降，躯干和双膝保持稳定。","在肩部舒适的深度停住，然后伸肘回到上方。"],
    'machine-chest-supported-row':["双脚稳定，胸贴支撑垫，双臂在前方。","屈肘拉回握把，胸部保持贴垫。","握把接近肋部即停，然后缓慢伸臂。"],
    'reverse-pec-deck':["面向靠垫，胸部贴稳，手在前方握把，肘微屈。","维持肘角，双臂向两侧展开。","到肩部可控范围即停，然后缓慢回程。"],
    'pull-up':["用固定横杆正握，稳定悬垂。","肘向下拉，髋腿保持稳定。","到可控高度后，缓慢下放。"],
    'straight-arm-pulldown':["双手握高位短杆，肘微屈。","保持肘角，以肩部运动将杆向下带。","短杆接近大腿前侧后，缓慢控制回程。"],
    'one-arm-cable-row':["双脚支撑，单手握低位把手，肩髋朝前。","上臂带动手肘向后，保持身体朝向。","握把接近同侧肋部后，伸臂回位并换侧。"],
    'cable-curl':["短杆置于大腿前方，上臂贴近身体。","屈肘上举，固定上臂。","在可控终点停住，缓慢放下。"],
    'cable-crunch':["面对滑轮跪稳，持绳靠近头侧。","固定髋部，肋骨向骨盆卷近。","收紧腹部到可控位置，再缓慢伸展还原。"],
    'machine-crunch':["坐稳并固定双脚，调节肩部支撑。","卷动躯干带动器械，双手保持稳定。","到可控收紧位置后，缓慢复位。"],
    'machine-standing-calf':["肩贴垫，前脚掌踩在台阶上，脚跟悬空。","膝角保持稳定，逐步抬起脚跟。","脚跟到可控顶点后，慢慢放回。"],
    deadlift:['杠铃靠近小腿，髋部后移，双手在腿外握杠并收紧躯干。','双脚推地，手臂伸直，杠铃贴腿越过膝部；不要主动耸肩或弯肘。','髋膝自然伸直站稳，不向后过度仰腰；随后控制下放。'],
    'pause-bench':['握稳杠铃，肩背与臀部贴凳、双脚踏地。','下放至胸肌下缘后短暂停稳，不弹胸；保护条件不足不练习大重量。','平稳推起，身体支撑点不变，再控制下放。'],
    'close-bench':['采用约肩宽握距，避免双手挤在一起。','杠铃下放至胸肌下缘，肘部靠近躯干、手腕在肘上方。','保持支撑，将杠铃推回胸部上方。'],
    'front-squat':['交叉臂前架示范：杠铃由前三角肌承托，肘部抬起。','足底保持着地，膝盖沿脚尖方向移动，控制下蹲。','保持肘位，腿部发力回站；握法需现场指导确认。'],
    sumo:['宽站距、脚尖外展，双手在双腿内握杠。','杠铃靠近身体，膝髋协调伸展，站距不变。','站直即止，不后仰；沿贴身路径控制回落。'],
    'back-extension':['大腿贴垫、脚踝固定，身体保持自然直线。','以髋关节为轴折叠，背部不主动弓起。','伸髋回到身体成线即停止，不追求腰部后仰。'],
    'step-up':['双手各持一铃，前脚完整踩上稳固台阶。','前腿发力上台，后脚离地，避免后腿用力蹬地。','台上站稳，再有控制地下台，按计划换侧。'],
    'bird-dog':['四点支撑：手在肩下，膝在髋下。','伸展对侧手脚，躯干与骨盆保持稳定。','回到四点支撑，再换另一侧。'],
    row:['胸部贴稳斜凳，双手持铃自然下垂。','肘向后拉，胸部不离开靠垫。','拉至可控终点后缓慢下放。'],
    lateral:['肘微屈，双臂放在体侧。','向两侧平稳抬臂，不耸肩。','抬至舒适肩高即止，再缓慢下放。'],
    pressdown:['屈肘握住绳索，上臂稳定。','保持肘部位置向下伸展。','伸肘至可控终点后缓慢还原。'],
    dbbench:['肩背和臀部贴凳，两铃在胸侧，前臂近竖直。','双手平稳上推，手腕保持稳定。','推至可控顶端，不撞击哑铃；缓慢下降。'],
    plank:['前臂和足尖支撑，肘在肩下，建立躯干直线。','保持呼吸；姿势开始变形即结束计时。']
  };
  const media=typeof module!=='undefined'?require('./media-manifest'):(globalThis.MuscleMedia||{});
  for(const e of exercises){
    if(e.id==='weighted-bridge')e.purpose='补充地面支撑下的髋伸训练，重点训练臀部；不能等同替代腿弯举的屈膝功能，与凳上臀推分别校准';
    e.primaryMuscles=primary[e.id]||e.primaryMuscles;
    e.secondaryMuscles=e.muscles.filter(m=>!e.primaryMuscles.includes(m));
    e.media={...e.media,status:media[e.id]?.status||'pending',available:media[e.id]?.status==='reviewed',reviewLabel:media[e.id]?.status==='reviewed'?'AI 生成示意 · 已做视觉筛查 · 待专业教练复核':'AI 生成示意 · 待视觉筛查',frames:media[e.id]?.frames||[],thumbnail:media[e.id]?.thumbnail,phaseCues:phaseCues[e.id]||e.steps.slice(0,e.media.phases.length)};
    if(e.id==='side-plank'||e.id==='suitcase-hold')e.measurement.sideInstructions='左右分别保持指定秒数';
  }
  const index=new Map(exercises.map(e=>[e.id,e]));
  const normalize=text=>String(text).normalize('NFKC').toLowerCase().replace(/[\s\-_/.,，（）()]+/g,'');
  const searchNames=new Map(exercises.map(e=>[e.id,[e.name,e.en,...e.aliases].map(normalize)]));
  function searchExercises({muscle='',equipment:category='',query=''}={}) {
    const term=normalize(query);
    return exercises.filter(e=>(!muscle||e.muscles.includes(muscle))&&(!category||category===equipment[0]||e.equipment===category)&&
      (!term||searchNames.get(e.id).some(name=>name.includes(term))));
  }
  function equipmentReason(exercise,profile) {
    if(Array.isArray(profile?.equipment)&&!profile.equipment.includes(exercise.equipment))return '未勾选'+exercise.equipment;
    if(!Array.isArray(profile?.equipmentDetails))return '';
    const missing=exercise.requiredKit.filter(id=>!profile.equipmentDetails.includes(id));
    return missing.length?'缺少 '+missing.map(id=>kit[id]).join('、'):'';
  }
  const catalog = {lifts,muscles,equipment,exercises,groups,kit,byId:id=>index.get(id),searchExercises,equipmentReason};
  if(typeof module !== 'undefined') module.exports=catalog; else globalThis.MuscleCatalog=catalog;
})();
