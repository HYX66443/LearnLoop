// Fixed, synthetic course notes. The assessment never reads a learner's database.
export const documents = [
  {
    id: "bounds", title: "二分查找的循环不变量",
    content: "查找开始前，先写出初始搜索区间和目标值。\n循环不变量要求每次更新边界后，区间仍包含所有可能的目标位置。"
  },
  {
    id: "order", title: "有序数组的比较规则",
    content: "在升序数组中，中间值左侧的元素都不大于它。根据这个上界判断能否排除左半边。\n无序数组不满足单调性，二分查找可能漏掉目标。"
  },
  {
    id: "lower", title: "二分查找与重复元素",
    content: "lower_bound 查找第一个大于等于目标值的位置。\n遇到重复元素时，即使中间值等于目标值，也要继续检查左侧才能找到首次出现的位置。"
  },
  {
    id: "stack", title: "栈与 LIFO",
    content: "栈遵循后进先出规则。入栈与出栈都发生在栈顶。\n括号匹配时，右括号应与最近一个未匹配的左括号配对。"
  },
  {
    id: "queue", title: "队列与 FIFO",
    content: "队列遵循先进先出规则，从队尾入队，从队头出队。\n循环队列利用取模运算让下标回到数组开头。"
  },
  {
    id: "bfs", title: "广度优先搜索 BFS",
    content: "广度优先搜索用队列逐层访问节点，入队时标记已访问，避免重复入队。\n无权图中，首次到达某个节点时经过的边数就是最短路径长度。"
  },
  {
    id: "dfs", title: "深度优先搜索 DFS",
    content: "深度优先搜索沿一条路径探索到底，再回溯到上一个分支。\n可以用显式栈模拟递归调用，并记录每个节点是否已访问。"
  },
  {
    id: "recursion", title: "递归与调用栈",
    content: "递归函数要有终止条件，每次调用都要缩小问题规模并靠近出口。\n递归层数过深时，调用栈可能溢出。"
  },
  {
    id: "memo", title: "动态规划与记忆化搜索",
    content: "记忆化搜索把子问题的结果存入缓存，避免重复计算。\n动态规划用状态转移方程描述子问题之间的依赖关系。"
  },
  {
    id: "hash", title: "哈希表冲突处理",
    content: "不同键映射到同一位置称为哈希冲突。链地址法把冲突的键放进同一个桶。\n装载因子是元素数量与桶数量的比值。"
  },
  {
    id: "transaction", title: "SQLite 事务与回滚",
    content: "事务的原子性要求一组写入全部成功或全部撤销。\nSQLite 遇到批量写入失败时可用 ROLLBACK 回滚事务。"
  },
  {
    id: "version", title: "乐观锁与并发更新",
    content: "并发提交时，乐观锁把旧版本号加入更新条件。受影响行数为零意味着发生版本冲突，需要重新读取。"
  },
  {
    id: "index", title: "数据库索引",
    content: "数据库索引加快条件查找，但更新数据时也要维护索引。\n组合索引的列顺序影响查询能否使用最左前缀。"
  },
  {
    id: "sort", title: "归并排序的稳定性",
    content: "归并排序在合并两个有序数组时，如果键值相等，先取左侧元素可以保持相对顺序。"
  },
  {
    id: "overview", title: "算法课程复习提纲",
    content: "第一讲复习二分查找、循环不变量、有序数组与更新边界。\n第二讲比较栈、队列、后进先出和先进先出规则。\n第三讲复习 BFS、DFS、无权图最短路径、递归调用栈与重复入队。\n第四讲讨论数据库索引、SQLite 事务回滚、并发更新与版本冲突。"
  },
  {
    id: "cache", title: "缓存设计实验",
    content: "先记录一组按时间排序的页面访问请求，每个请求包含页面标识和访问时刻。用一张表格跟踪缓存中的页面，逐个处理请求，观察每一步发生了什么。缓存尚未装满时，可以直接放入新页面。若页面已经存在，则只需调整它的访问记录，不应重复占用空间。为了对比不同容量下的表现，应当固定请求序列，并对每次实验重新初始化缓存。记录命中次数和总请求数，再计算命中率。还可以手动构造一个反复访问少量页面的例子，观察热点变化。最后分析一个新页面到达且所有位置已经占用的情况，讨论不同策略如何选择要移除的页面，并比较不同选择对下一次请求的影响。LRU 淘汰最近最少使用的页面，常用哈希表和双向链表实现常数时间的访问与移动。"
  }
];

// Each key identifies a relevant document. Its value must appear in the returned passage.
export const queries = [
  { query: "二分查找更新边界时要保持什么不变量？", evidence: { bounds: "仍包含所有可能的目标位置" } },
  { query: "为什么二分查找能排除左半边", evidence: { order: "都不大于它" } },
  { query: "无序数组上做二分查找有什么风险", evidence: { order: "可能漏掉目标" } },
  { query: "重复元素首次出现的位置怎么找", evidence: { lower: "继续检查左侧" } },
  { query: "LOWER_BOUND 是什么意思", evidence: { lower: "第一个大于等于" } },
  { query: "栈的后进先出规则", evidence: { stack: "发生在栈顶" } },
  { query: "括号匹配要跟哪个左括号配对", evidence: { stack: "最近一个" } },
  { query: "队列先进先出从哪里取元素", evidence: { queue: "队头出队" } },
  { query: "循环队列下标怎么回到开头", evidence: { queue: "取模运算" } },
  { query: "BFS 无权图最短路径", evidence: { bfs: "经过的边数" } },
  { query: "怎样避免重复入队", evidence: { bfs: "入队时标记" } },
  { query: "dfs 遍历何时回溯", evidence: { dfs: "探索到底" } },
  { query: "递归调用栈溢出", evidence: { recursion: "层数过深" } },
  { query: "递归为什么需要终止条件", evidence: { recursion: "缩小问题规模" } },
  { query: "记忆化如何避免重复计算", evidence: { memo: "存入缓存" } },
  { query: "链地址法如何处理哈希冲突", evidence: { hash: "同一个桶" } },
  { query: "装载因子怎么算", evidence: { hash: "桶数量的比值" } },
  { query: "SQLite 事务回滚", evidence: { transaction: "ROLLBACK" } },
  { query: "并发更新时怎么判断版本冲突", evidence: { version: "受影响行数为零" } },
  { query: "组合索引的列顺序", evidence: { index: "最左前缀" } },
  { query: "归并排序怎样保持稳定性", evidence: { sort: "先取左侧元素" } },
  { query: "LRU 用什么数据结构实现", evidence: { cache: "双向链表" } },
  { query: "比较 BFS 和 DFS 的遍历方式", evidence: { bfs: "逐层访问", dfs: "探索到底" } },
  { query: "LIFO 与 FIFO 有什么区别", evidence: { stack: "后进先出", queue: "先进先出" } },
  { query: "如何计算三角形的面积", evidence: {} },
  { query: "操作系统里进程调度的时间片", evidence: {} },
  { query: "如何更新显卡驱动", evidence: {} },
  { query: "机器学习中的梯度下降", evidence: {} },
  { query: "HTTP 缓存控制头怎么配置", evidence: {} },
  { query: "音乐播放列表的随机顺序", evidence: {} },
  { query: "怎样标记地图上的位置", evidence: {} },
  { query: "我不知道怎么开始", evidence: {} }
];

// Separate phrasings written after tuning on the development queries, on the same notes.
export const validationQueries = [
  { query: "更新搜索区间后，目标位置还能保留吗", evidence: { bounds: "仍包含所有可能的目标位置" } },
  { query: "在有序数组中能否依据中间值划定上界", evidence: { order: "都不大于它" } },
  { query: "想找首次出现的数，搜到相等的中间值后还需要往左查吗", evidence: { lower: "继续检查左侧" } },
  { query: "什么结构适合检查成对的括号", evidence: { stack: "最近一个" } },
  { query: "用取模运算实现队列有什么用", evidence: { queue: "回到数组开头" } },
  { query: "广度优先遍历时什么时候设置已访问标志", evidence: { bfs: "入队时标记" } },
  { query: "如何用显式栈代替递归", evidence: { dfs: "模拟递归调用" } },
  { query: "子问题结果能不能先存起来避免反复求解", evidence: { memo: "存入缓存" } },
  { query: "事务的原子性对多次写入有什么要求", evidence: { transaction: "全部成功或全部撤销" } },
  { query: "乐观锁为什么要传旧版本号", evidence: { version: "更新条件" } },
  { query: "索引维护会影响写入吗", evidence: { index: "维护索引" } },
  { query: "双向链表和哈希表是怎样配合淘汰页面的", evidence: { cache: "LRU 淘汰" } },
  { query: "如何设计网页的导航菜单", evidence: {} },
  { query: "Python 列表切片语法", evidence: {} },
  { query: "网络请求的超时怎么设置", evidence: {} },
  { query: "手机应用缓存如何清理", evidence: {} }
];

// Added after freezing the hybrid scoring rules. The two older sets are regression cases.
export const paraphrases = [
  { query: "找一个数时，每轮把范围砍掉一半，怎样保证它没有被丢掉", evidence: { bounds: "仍包含所有可能的目标位置" } },
  { query: "数组没排过序还能折半搜索吗", evidence: { order: "可能漏掉目标" } },
  { query: "同一个数字出现多次时怎样定位最靠前的那一个", evidence: { lower: "继续检查左侧" } },
  { query: "最后压进去的东西最先弹出，这是什么结构", evidence: { stack: "后进先出" } },
  { query: "队列中最早加入的那个要从哪一端拿走", evidence: { queue: "队头出队" } },
  { query: "在每条边代价相同的图上，如何找到步数最少的路线", evidence: { bfs: "最短路径长度" } },
  { query: "递归一直调用自己不停下来会有什么后果", evidence: { recursion: "调用栈可能溢出" } },
  { query: "把算过的子问题答案保存起来能省掉哪些工作", evidence: { memo: "存入缓存" } },
  { query: "两个键算出了相同的哈希值，能放在一个桶里吗", evidence: { hash: "链地址法" } },
  { query: "一批数据库操作中途出错，怎么撤回前面成功的写入", evidence: { transaction: "ROLLBACK" } },
  { query: "排序时如何让相同的键保留原来的先后次序", evidence: { sort: "先取左侧元素" } },
  { query: "LRU 缓存满了优先移除哪一页", evidence: { cache: "最近最少使用" } },
  { query: "浏览器怎么强制刷新网页缓存", evidence: {} },
  { query: "排队买票时怎么用手机选座", evidence: {} },
  { query: "怎么撤销上次提交的 Git 记录", evidence: {} },
  { query: "怎样计算图像的像素数量", evidence: {} }
];
