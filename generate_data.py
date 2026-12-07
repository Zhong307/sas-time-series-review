from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path('/Users/zhongyiye/Desktop/JUNIOR YEAR/大三上/应用时间序列')
SOURCE = ROOT / '307435应用时间序列分析（第6版）SAS程序'
OUT = ROOT / 'sas-review-web' / 'app-data.js'

CHAPTER_INFO = {
    '第一章': ('1', '数据录入与绘图', 'data', 1.0),
    '第二章': ('2', '平稳性与白噪声', 'stationarity', 1.0),
    '第三章': ('3', 'AR MA ARMA识别', 'identification', 1.0),
    '第四章': ('4', '平稳ARMA建模', 'arma', 1.0),
    '第五章': ('5', '差分与ARIMA', 'arima', 1.0),
    '第六章': ('6', '季节分解与预测', 'seasonal', 1.0),
    '第七章': ('7', 'ARCH与GARCH', 'garch', 1.0),
    '第八章': ('8', '传递函数与协整', 'transfer', 0.35),
    '第九章': ('9', '多种动态模型', 'dynamic', 0.35),
}

# title, purpose, key points, result visual, result interpretation, tags
META: dict[str, tuple[str, str, list[str], str, str, list[str]]] = {
    '第一章/example1_1': ('读取带日期的价格数据', '直接读取日期变量和价格并打印检查。', ['INPUT中的日期格式', 'FORMAT只改变显示', 'PROC PRINT核对数据'], 'data-table', '输出是日期、价格的数据表，应检查日期顺序、变量类型与缺失值。', ['DATA步','日期','PRINT']),
    '第一章/example1_2': ('自动生成月度日期', '按观测序号从起始月逐月生成时间变量。', ['INTNX按月推进', '_N_-1保证首期不偏移', 'MONYY显示年月'], 'data-table', '输出时间应按月连续递增，第一条就是起始月份。', ['INTNX','月度','日期']),
    '第一章/example1_3': ('价格对数变换', '生成月度日期并计算价格的自然对数。', ['LOG压缩尺度', '可稳定方差', '对数差分可近似增长率'], 'transform', '对数序列保留原走势但尺度被压缩，高值区波动通常减弱。', ['LOG','变量变换','日期']),
    '第一章/example1_4': ('筛选对数价格子样本', '从已有数据集中保留指定变量并按日期筛选。', ['SET读取数据集', 'KEEP保留变量', 'WHERE筛选观测'], 'data-table', '输出只包含筛选日期之后的time和logprice，首期应符合WHERE条件。', ['SET','KEEP','WHERE']),
    '第一章/example1_5': ('规则化时间轴', '使用PROC EXPAND识别时间ID并生成扩展后的规则时间序列。', ['ID指定时间轴', '比较扩展前后观测', '未指定转换时不要臆断插值方法'], 'data-table', '重点比较原数据与新数据的时间点、缺失值和观测数。', ['EXPAND','时间频率','ID']),
    '第一章/example1_6': ('双序列叠加图', '在同一坐标系绘制两个价格序列并设置不同点线样式。', ['OVERLAY叠加', 'SYMBOL控制颜色点型连线', '比较同步与差异'], 'two-lines', '观察两条序列是否同向、领先滞后、波动幅度是否相近。', ['GPLOT','OVERLAY','双序列']),
    '第一章/绘图1-1': ('年度产量时序图', '绘制年度产量连线图。', ['横轴年份', '纵轴产量', '观察趋势异常值'], 'trend', '应从趋势、波动幅度和异常年份三个方面解释。', ['GPLOT','趋势','产量']),
    '第一章/绘图1-2': ('年度价格时序图', '绘制年度价格序列。', ['价格随时间变化', '判断趋势', '判断波动幅度变化'], 'trend', '若均值随时间变化则原序列可能非平稳，需进一步检验。', ['GPLOT','价格','趋势']),
    '第一章/绘图1-3': ('太阳黑子周期图', '绘制太阳黑子年度序列并观察周期。', ['固定间隔峰谷', '周期性', '不能仅凭图确定模型'], 'cycle', '重复峰谷说明周期特征，后续结合ACF确认周期长度。', ['GPLOT','周期','太阳黑子']),

    '第二章/example2_1': ('年度频数相关分析', '绘制年度频数并用PROC ARIMA输出相关分析。', ['NLAG=22输出22阶', '看ACF与PACF', '看白噪声检验'], 'acf-panel', '根据时序图和ACF判断是否平稳、是否白噪声以及有无可建模结构。', ['IDENTIFY','ACF','白噪声']),
    '第二章/例2_1': ('原序列与一阶差分', '比较百分比原序列和一阶差分序列的相关结构。', ['DIF是一阶差分', '差分消除趋势', '分别识别原序列与差分序列'], 'before-after', '原序列若有趋势、ACF慢衰减而差分后围绕0快速衰减，说明差分有效。', ['差分','ACF','平稳性']),
    '第二章/例2_2': ('月降雨序列识别', '分析月降雨量的时序图与相关性。', ['月度数据', '看季节滞后', '白噪声联合检验'], 'seasonal-acf', '若12、24阶有峰则存在年度季节性；p小则不是白噪声。', ['月度','季节性','白噪声']),
    '第二章/例2_3': ('自杀率序列识别', '观察自杀率时间趋势并进行相关分析。', ['时序图看趋势', 'ACF是否慢衰减', '进一步做平稳性检验'], 'trend-acf', '若趋势明显且ACF慢衰减，应警惕非平稳并做ADF或差分。', ['趋势','ACF','识别']),
    '第二章/例2_4': ('模拟白噪声', '用固定种子模拟标准正态白噪声并验证其特征。', ['RANNOR生成正态随机数', '预热期', '白噪声ACF不显著'], 'white-noise', '时序图无规律，ACF除0阶外大多在置信带内，白噪声检验p应较大。', ['模拟','白噪声','RANNOR']),
    '第二章/例2_5': ('ADF单位根检验', '对年度序列做ADF检验。', ['ADF原假设为单位根', 'Pr<Tau小于0.05才拒绝', '选择Zero Mean Single Mean Trend'], 'adf-table', '根据与图形匹配的ADF类型判断平稳性，不能只挑最小p值。', ['ADF','单位根','平稳性']),

    '第三章/example3_1': ('AR MA ARMA联合模拟', '同时模拟AR(1)、MA(1)和ARMA(1,1)并比较ACF/PACF。', ['AR的PACF截尾', 'MA的ACF截尾', 'ARMA两者拖尾'], 'model-compare', '三组相关图用于验证AR、MA、ARMA的定阶口诀。', ['模拟','AR','MA','ARMA']),
    '第三章/例3_1': ('AR模型平稳性比较', '模拟不同AR系数和AR(2)结构，观察平稳与爆炸轨迹。', ['AR根决定平稳性', '绝对值大于等于1有风险', '振荡不等于非平稳'], 'stability', '稳定序列围绕固定水平，爆炸序列振幅持续扩大。', ['AR','平稳性','特征根']),
    '第三章/例3_5': ('AR模型ACF PACF比较', '模拟四种AR结构并分别绘制ACF与PACF。', ['ACF拖尾', 'PACF按AR阶数截尾', '负根可正负交替衰减'], 'ar-grid', '根据PACF最后显著阶判断AR候选阶数，结合理论根解释衰减形状。', ['AR','ACF','PACF']),
    '第三章/例3_6': ('MA模型与可逆性', '模拟不同MA结构并比较相关图。', ['MA的ACF截尾', 'PACF拖尾', '不可逆模型可能有等价可逆表示'], 'ma-grid', 'ACF最后显著阶辅助确定q；仅凭ACF不能区分等价的可逆与不可逆表示。', ['MA','可逆性','ACF']),
    '第三章/例3_8': ('ARMA(1,1)模拟', '模拟ARMA(1,1)，输出ACF和PACF。', ['100期预热消除初值', 'ACF与PACF均拖尾', '白噪声检验显著'], 'arma-panel', '序列平稳但非白噪声，ACF与PACF都快速衰减，符合ARMA特征。', ['ARMA','模拟','拖尾']),

    '第四章/example4_1': ('MINIC定阶与MA预测', '用MINIC辅助定阶，比较有无常数的MA(4)并预测。', ['MINIC比较BIC', 'NOINT删除常数', 'FORECAST输出区间'], 'forecast', '选择参数显著、信息准则较小且残差白噪声的模型，再解释预测区间。', ['MINIC','MA','预测']),
    '第四章/例4-1': ('AR(1)估计预测', '对年度序列估计AR(1)并预测未来10年。', ['METHOD=ML最大似然', 'AR1参数持续性', '预测区间随步长扩大'], 'forecast', '拟合线应跟踪历史值，预测区间越远通常越宽。', ['AR(1)','ML','预测']),
    '第四章/例4-7': ('AR与MA模型比较', '对同一平稳序列分别估计MA(2)和AR(1)。', ['不能只看AIC', '比较参数显著性', '检查残差白噪声'], 'model-selection', '最终模型需同时满足参数合理、残差白噪声和信息准则较优。', ['模型比较','AIC','残差']),
    '第四章/例4_2': ('MA(1)模型', '通过ADF和相关图识别并估计MA(1)。', ['先确认平稳', 'ACF一阶截尾', 'PACF拖尾'], 'ma1', 'ACF只在1阶显著且参数显著、残差合格时支持MA(1)。', ['MA(1)','ADF','定阶']),
    '第四章/例4_3': ('差分后ARMA(1,1)', '对变化量再差分并估计ARMA(1,1)。', ['DIF生成差分', 'ADF确认差分后平稳', 'ACF PACF双拖尾'], 'arma-panel', '原序列需先差分；差分后相关图双拖尾，候选为ARMA。', ['ARMA','差分','ADF']),

    '第五章/example5_1': ('ARIMA(1,1,0)与漂移', '对原序列一阶差分，比较有无常数的AR(1)。', ['VAR=X(1)代表一阶差分', '比较MU显著性', 'NOINT无漂移'], 'arima-forecast', '若差分后AR1显著且MU不显著，采用无漂移ARIMA(1,1,0)。', ['ARIMA','漂移','NOINT']),
    '第五章/例5-1': ('一阶差分识别', '比较原序列和一阶差分图并识别差分后结构。', ['趋势消除', '差分后均值稳定', '再看ACF白噪声'], 'before-after', '若差分后稳定且ADF显著，则原序列为I(1)。', ['差分','I(1)','识别']),
    '第五章/例5-2': ('多种平稳化变换', '比较普通差分、二阶差分、对数、对数差分及平方。', ['LOG稳定方差', 'DIF消除趋势', '平方突出波动大小'], 'transform-grid', '根据均值和方差哪一项不稳定选择变换，避免过度差分。', ['变换','LOG','差分']),
    '第五章/例5-3': ('趋势与季节双差分', '对月度牛奶序列做一阶差分和12步季节差分。', ['DIF消趋势', 'DIF12消年度季节', '双差分后应围绕0'], 'seasonal-diff', '原序列趋势和季节明显，双差分后若稳定说明处理有效。', ['季节差分','月度','平稳化']),
    '第五章/例5-5': ('随机游走模拟', '累加随机冲击生成随机游走并观察一阶差分。', ['水平序列冲击永久积累', '原序列非平稳', '差分后是白噪声'], 'random-walk', '水平序列漫游，差分序列围绕0随机波动，符合ARIMA(0,1,0)。', ['随机游走','单位根','差分']),
    '第五章/例5-6': ('GNP的ARIMA预测', '一阶差分GNP后估计AR(1)并预测。', ['原序列趋势', '差分后AR1', '对应ARIMA(1,1,0)'], 'arima-forecast', '预测解释既看点预测趋势，也看随步长扩大的区间。', ['GNP','ARIMA','预测']),
    '第五章/例5-8': ('稀疏ARIMA模型', '一阶差分后只保留AR(1)和AR(4)。', ['P=(1,4)是稀疏AR', '不含2和3阶', '残差诊断'], 'sparse-ar', 'PACF可能在1和4阶突出；最终需看两参数显著性与残差。', ['稀疏AR','ARIMA','预测']),

    '第六章/example6_1': ('季度分解与三种预测', '比较X11、Winters和季节AR模型。', ['X11分量', '季度周期4', '不同预测方法比较'], 'decomposition', '结果应展示原序列、季节、季调、趋势和不规则项，并比较拟合。', ['X11','Winters','季度']),
    '第六章/例6-1': ('季度加法季节模型', '手工移动平均、X11和加法Winters处理季度序列。', ['季节振幅稳定用加法', 'SEASONS=4', '季调与趋势'], 'decomposition', '加法分解中季节波动以绝对量相加，季节振幅大致恒定。', ['加法季节','X11','Winters']),
    '第六章/例6-2': ('月度乘法季节模型', '手工比率分解、X11和乘法Winters处理月度序列。', ['季节振幅随水平扩大', 'SEASONS=12', '乘法季节因子围绕1'], 'multiplicative', '乘法季节因子通常围绕1，季调值等于原值除以季节因子。', ['乘法季节','月度','Winters']),
    '第六章/例6-4': ('简单指数平滑', '对无明显季节的年度温度序列进行指数平滑预测。', ['METHOD=EXPO', 'TREND=1', '近期权重更高'], 'smooth-forecast', '拟合线应平滑跟踪水平，适合无趋势或弱趋势序列。', ['指数平滑','EXPO','预测']),
    '第六章/例6-5': ('趋势指数平滑', '用Winters/Holt趋势模型预测年度用水量。', ['TREND=2线性趋势', 'WEIGHT指定平滑参数', 'OUTEST保存估计'], 'smooth-forecast', '预测线延续趋势，区间随步长增加而变宽。', ['Holt','Winters','趋势']),
    '第六章/例6-6': ('季度季节ARIMA', '对季度序列进行普通与4步季节差分并估计稀疏AR。', ['周期4', 'VAR=X(1,4)', 'P=(1,4)稀疏项'], 'seasonal-arima', '差分后季节峰消失，残差无4、8、12阶结构才算合格。', ['SARIMA','季度','季节差分']),
    '第六章/例6-7': ('月度航空模型结构', '对月度序列做(1,12)差分并拟合普通与季节MA。', ['周期12', 'Q=(1)(12)乘法MA', 'NOINT'], 'seasonal-arima', '差分后ACF在1和12阶突出常提示普通MA与季节MA结构。', ['SARIMA','月度','航空模型']),

    '第七章/example7_1': ('趋势回归与GARCH区间', '对趋势序列拟合AR误差并比较固定方差与GARCH条件区间。', ['DWPROB残差自相关', 'ARCHTEST条件异方差', 'CEV条件方差'], 'garch-bands', 'GARCH区间宽度随波动变化，固定方差区间宽度相对恒定。', ['AUTOREG','GARCH','区间']),
    '第七章/例7-1': ('收益率与平方收益率', '构造差分、对数收益率及平方序列观察波动聚集。', ['平方消除方向保留幅度', '大波动成群', '为ARCH检验做准备'], 'volatility', '收益率围绕0但平方收益率连续高值提示条件异方差。', ['收益率','平方','波动聚集']),
    '第七章/例7-2': ('ARCH GARCH估计诊断', '先建随机游走均值，再比较ARCH(4)和GARCH(1,1)。', ['ARCHTEST', '标准化残差', '平方标准化残差'], 'garch-diagnostic', '建模后z与z²应近似白噪声，QQ图检查正态性。', ['ARCH','GARCH','诊断']),
    '第七章/例7-3': ('GARCH变体比较', '比较GARCH、EGARCH、IGARCH和GARCH-in-Mean。', ['EGARCH检验不对称', 'IGARCH高持续性', 'GARCH-M风险溢价'], 'garch-compare', '依据参数显著性、信息准则和剩余ARCH效应选择方差模型。', ['EGARCH','IGARCH','GARCH-M']),

    '第八章/example8_1': ('动态回归与残差协整迹象', '检验x、y并用x解释y，保存残差、检验平稳性和预测。', ['CROSSCORR', 'INPUT=X', '残差ADF'], 'cross-correlation', '交叉相关用于识别延迟；长期回归后残差平稳才支持长期关系。', ['动态回归','交叉相关','残差ADF']),
    '第八章/example8_2': ('X12季调与异常点', '用X12进行regARIMA预调整、季节识别和乘法X11分解。', ['PREDEFINED=LOQ SEASONAL', 'DIFF SDIFF', 'MODE=MULT'], 'x12', '输出包含原序列、季节、趋势和不规则项，异常点/日历效应先被回归处理。', ['X12','regARIMA','季调']),
    '第八章/例8-1': ('复杂传递函数', '分别建输入和输出模型，再通过交叉相关建立延迟传递函数。', ['预白化', '3$延迟3期', '分子分母动态结构'], 'transfer', '输入冲击延迟若干期影响输出，并按分母结构衰减。', ['传递函数','预白化','延迟']),
    '第八章/例8-2': ('干预与季节调整', '用1960年阶跃变量和季节虚拟变量解释臭氧序列。', ['X1阶跃干预', 'X2季节分组', '回归误差ARIMA'], 'intervention', '政策线后水平持续变化看阶跃系数；残差仍需通过季节ARIMA诊断。', ['干预','阶跃','季节']),
    '第八章/例8-3': ('协整与误差修正', '对数长期回归、残差ADF、预测并建立ECM。', ['I(1)变量', '长期残差平稳', 'LAG_ECM负且显著'], 'cointegration', '残差平稳支持协整；误差修正系数表示每期恢复均衡的比例。', ['协整','ECM','对数']),
    '第八章/例8-4': ('多变量动态回归筛选', '检验多变量单整阶数并比较含不同滞后变量的回归。', ['先检验阶数', '本期与滞后解释变量', '删减不显著变量'], 'multivariate', '比较多个MODEL语句的显著性和诊断，形成简洁动态回归。', ['多元时序','滞后','筛选']),

    '第九章/sasuser.example9_1(ARIMA模型分析）': ('ARIMA路线', '对y差分、ADF与MINIC定阶，拟合AR(3)。', ['DIFY=DIF(Y)', 'MINIC', '样本内拟合'], 'arima-forecast', '差分后平稳、AR3显著且残差白噪声才接受。', ['ARIMA','MINIC','AR(3)']),
    '第九章/sasuser.example9_1(因变量关于时间的回归模型）': ('趋势回归路线', '用AUTOREG把y对时间t回归并检查DW和ARCH。', ['Y=T趋势', 'DWPROB', 'ARCHTEST'], 'trend-fit', '拟合线解释确定性趋势，残差诊断决定是否需AR误差或GARCH。', ['趋势回归','DW','ARCH']),
    '第九章/sasuser.example9_1(延迟因变量回归模型）': ('滞后因变量路线', '用lag(y)解释y并后退筛选AR误差。', ['LAGY=上一期', 'LAGDEP请求Durbin h', 'BACKSTEP筛选'], 'lagged-fit', '若滞后系数显著说明持续性；残差白噪声才合格。', ['滞后因变量','LAGDEP','BACKSTEP']),
    '第九章/sasuser.example9_2(多元时序建模)': ('多元输入路线', '将x与y合并，使用x动态解释y并检验残差。', ['SET横向逐行读取需观测对齐', 'CROSSCORR', 'INPUT=X'], 'cross-correlation', '输入系数和交叉相关解释x对y的方向及延迟，残差ADF检查长期关系迹象。', ['多元时序','INPUT','交叉相关']),
}

ISSUES = {
    '第七章/example7_1': ('数据末尾含乱码字符，可能导致CARDS读取异常。', '删除乱码字符，保留单独分号结束数据。'),
    '第七章/例7-3': ('identify var=x(1) statinarity=(pp);', 'identify var=x(1) stationarity=(pp);'),
    '第八章/example8_1': ('symbol2 c=rd i=join v=none;', 'symbol2 c=red i=join v=none;'),
}

def clean_code(text: str) -> str:
    # Keep executable code but collapse large inline data blocks for readable browser display.
    lines = text.replace('\r\n', '\n').replace('\r', '\n').splitlines()
    out: list[str] = []
    in_cards = False
    card_count = 0
    for line in lines:
        low = line.strip().lower()
        if re.match(r'^(cards|datalines)\s*;', low):
            in_cards = True
            card_count = 0
            out.append(line)
            continue
        if in_cards:
            if line.strip() == ';' or line.strip().endswith(';') and card_count > 0:
                if card_count > 6:
                    out.append(f'/* ... 省略 {card_count - 6} 行原始数据，源文件中保留完整数据 ... */')
                out.append(';')
                in_cards = False
                continue
            card_count += 1
            if card_count <= 6:
                out.append(line)
            continue
        out.append(line)
    return '\n'.join(out).strip()

def keyword_groups(meta: tuple[str, str, list[str], str, str, list[str]]) -> list[list[str]]:
    title, purpose, points, visual, interpretation, tags = meta
    groups = []
    for p in points[:4]:
        tokens = [x for x in re.split(r'[，、；：（）() /]+', p) if len(x) >= 2]
        if tokens:
            groups.append(tokens[:3])
    groups.append([tags[0]])
    return groups[:5]

programs = []
for path in sorted(SOURCE.rglob('*.sas')):
    rel = str(path.relative_to(SOURCE)).replace('.sas', '')
    chapter = path.parent.name
    if rel not in META:
        raise RuntimeError(f'Missing metadata: {rel}')
    num, chapter_title, chapter_tag, weight = CHAPTER_INFO[chapter]
    meta = META[rel]
    title, purpose, points, visual, interpretation, tags = meta
    source_code = path.read_text(errors='replace')
    issue = ISSUES.get(rel)
    programs.append({
        'id': f'c{num}-{len([p for p in programs if p["chapter"] == num]) + 1}',
        'chapter': num,
        'chapterName': chapter_title,
        'chapterWeight': weight,
        'file': path.name,
        'relPath': str(path.relative_to(SOURCE)),
        'title': title,
        'purpose': purpose,
        'points': points,
        'visual': visual,
        'interpretation': interpretation,
        'tags': [chapter_tag] + tags,
        'code': clean_code(source_code),
        'originalCode': source_code.strip(),
        'issue': {'problem': issue[0], 'fixed': issue[1]} if issue else None,
        'keywords': keyword_groups(meta),
    })

homework = (SOURCE / '作业.txt').read_text(errors='replace')
repairs = [
    {'title': '第七章例7-3拼写', 'original': 'identify var=x(1) statinarity=(pp);', 'fixed': 'identify var=x(1) stationarity=(pp);', 'why': 'STATIONARITY拼写错误会导致选项不被识别。'},
    {'title': '第八章example8_1颜色', 'original': 'symbol2 c=rd i=join v=none;', 'fixed': 'symbol2 c=red i=join v=none;', 'why': 'RD不是标准颜色名，原意明显是RED。'},
    {'title': '综合作业点型', 'original': 'symbol v=quare c=red,i=join;', 'fixed': 'symbol v=square c=red i=join;', 'why': 'SQUARE拼写错误，且选项之间不需要逗号。'},
    {'title': '安全带数据列数', 'original': 'input driver fpassenger bpassenger km price law;\n/* 原始数据每行仅见5列 */', 'fixed': "input driver fpassenger bpassenger km price;\nt=intnx('month','1jan1969'd,_n_-1);\nlaw=(t>='01feb1983'd);", 'why': '输入变量数必须与每行数据列数一致，Law应按政策日期构造。'},
    {'title': '政策参考线', 'original': "plot driver*t=1 / href='01jan1969'd;", 'fixed': "plot driver*t=1 / href='01feb1983'd;", 'why': '1969年是样本起点；若要标记安全带法，应使用政策实施时点。'},
    {'title': '普通二阶差分', 'original': 'identify var=x(2,12); /* 注释称普通二阶差分 */', 'fixed': 'identify var=x(1,1,12); /* 普通二阶差分+12步季节差分 */', 'why': 'x(2)是滞后2差分(1-B²)，不是连续两次一阶差分(1-B)²。'},
    {'title': '稀疏AR与乘法AR', 'original': 'estimate p=(1,4); /* 被注释成乘法季节AR */', 'fixed': 'estimate p=(1)(4); /* 普通AR(1)×季节AR(4) */', 'why': '逗号表示稀疏滞后1和4；分组括号表示乘法因子并产生交叉项。'},
    {'title': '第七章数据乱码', 'original': '... 170.32\n��\nproc gplot ...', 'fixed': '... 170.32\n;\nproc gplot ...', 'why': 'CARDS数据必须用单独分号结束，乱码可能导致读取失败。'},
]

chapters = [
    {'id': num, 'name': name, 'tag': tag, 'weight': weight,
     'count': sum(1 for p in programs if p['chapter'] == num)}
    for name_key, (num, name, tag, weight) in CHAPTER_INFO.items()
]

payload = {
    'generatedAt': '2026-12-05',
    'sourcePath': str(SOURCE),
    'chapters': chapters,
    'programs': programs,
    'repairs': repairs,
    'homeworkExcerpt': clean_code(homework),
}
OUT.write_text('window.SAS_STUDY_DATA = ' + json.dumps(payload, ensure_ascii=False) + ';\n')
print(f'Wrote {OUT} with {len(programs)} programs')
