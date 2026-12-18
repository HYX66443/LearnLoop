# 相关项目调研

## 借鉴方向

- [Jens-Lauritsen/socratic_tutor](https://github.com/Jens-Lauritsen/socratic_tutor) 将 Tutor Engine、Teaching Agent、Context Agent、Evaluation Agent 和本地学习画像拆开，适合作为模块边界参考。
- [tanghaotian/socratic-tutor](https://github.com/tanghaotian/socratic-tutor) 强调基于回答信号调整问题类型和深度，并记录掌握度、误区、学习速度和阶段性复习结果，适合作为学习状态模型参考。
- [digillab-lmu/smart-rag](https://github.com/digillab-lmu/smart-rag) 将课程材料、检索来源、跨会话学习进度和概念前置关系纳入系统，适合作为后续 RAG 与知识图谱阶段的参考。
- [gittzz/deeptutor](https://github.com/gittzz/deeptutor) 把 Chat、Quiz、Research、Visualize 和 Mastery Practice 放在同一套学习上下文中，适合作为长期产品形态参考。
- [Ljyustc/SocraticLM](https://github.com/Ljyustc/SocraticLM) 通过 Dean–Teacher–Student 多智能体流程构造苏格拉底式教学数据，并提出教学质量评估维度，适合作为评测设计参考。

## 本项目的第一阶段取舍

先实现可解释、可测试的教学策略和学习状态模型，再接入模型与检索。这样每次接入新模型时，都可以比较“直接回答”和“过程辅导”在提示等级、反思完成率、掌握度变化上的差异。
