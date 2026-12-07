# SAS 时间序列考试训练系统

这是一个适配电脑与平板的静态复习网页，支持按章节复习、随机抽题、程序阅读、图表解读、作答评分与答案解析。第 8、9 章按较低频率抽题；答题记录保存在当前浏览器的本地存储中。

## 在线使用

发布到 GitHub Pages 后访问：<https://zhong307.github.io/sas-time-series-review/>

## 本地运行

在本文件夹运行：

```bash
python3 -m http.server 8765 --bind 127.0.0.1
```

浏览器访问 <http://127.0.0.1:8765/>。

## 更新题库

修改源程序后运行：

```bash
python3 generate_data.py
```

随后重新发布 `app-data.js` 等网页文件即可。
