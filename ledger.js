/* StillLedger · illustrative data only. All arithmetic uses integer fen.
   Freeze the interface and return a new read model on every call. */
(function (root) {
  'use strict';

  const months = ['2026-04', '2026-05', '2026-06'];
  const amount = cents => cents / 100;
  const pad = n => String(n).padStart(2, '0');
  // 2025-11 through 2026-06. Negative indices relative to January are allowed.
  const inputs = [
    // rent, groceries, shopping, transport, leisure, income, refund
    [146000, 81760, 44200, 16100, 26800, 870000, 3500],
    [146000, 94680, 64600, 23800, 28950, 910000, 7000],
    [150000, 87300, 65230, 13600, 32000, 920000, 6900],
    [150000, 95900, 48600, 23200, 47200, 880000, 5000],
    [150000, 78200, 38900, 24600, 28100, 920000, 5900],
    [150000, 92150, 57600, 17500, 27700, 940000, 8200],
    [150000, 95680, 52300, 18200, 48500, 920000, 4500],
    [150000, 86450, 52100, 15600, 22400, 960000, 12000]
  ];
  const installments = [
    { start: 1, term: 3, cost: 35900, title: '季付运动卡' },
    { start: 4, term: 3, cost: 35900, title: '季付运动卡' },
    { start: 6, term: 12, cost: 96000, title: '全年阅读会员' }
  ];
  // Match the desktop allocated() rule: distribute leftover fen earliest first.
  function recognized(plan, month, basis) {
    const offset = month - plan.start;
    if (offset < 0 || offset >= plan.term) return 0;
    if (basis === 'cash') return offset === 0 ? plan.cost : 0;
    const part = Math.floor(plan.cost / plan.term);
    return part + (offset < plan.cost % plan.term ? 1 : 0);
  }
  function entries(m, basis) {
    const [rent, meals, shopping, travel, leisure, salary, refund] = inputs[m+1];
    const rows = [
      [28, '午间简餐', '餐饮', -2650],
      [27, '城市地铁', '出行', -600],
      [26, '退回帆布包', '购物', refund],
      [24, '周末电影', '休闲', -6800],
      [22, '日用采购', '购物', -shopping + refund],
      [20, '工资到账', '收入', salary],
      [17, '市集与三餐', '餐饮', -meals + 2650],
      [15, '通勤月票', '出行', -travel + 600],
      [12, '帆布包', '购物', -refund],
      [10, '展览与书店', '休闲', -leisure + 6800],
      [2, '当月房租', '居住', -rent]
    ];
    for (const plan of installments) {
      const cost = recognized(plan, m, basis);
      if (cost) rows.push([7, plan.title + (basis === 'cash' ? '' : ' · 月摊'), '休闲', -cost]);
    }
    return rows.sort((a,b) => b[0]-a[0]);
  }
  const monthNo = m => (m + 11) % 12 + 1;
  const sum = (list, get) => list.reduce((total,row) => total + get(row), 0);
  const net = rows => sum(rows,r => r[2] === '收入' ? 0 : -r[3]);

  function report(month = months[2], basis = 'cash') {
    if (!months.includes(month) || !['cash','accrual'].includes(basis)) {
      throw new RangeError('请选择示例账本中的月份与统计口径。');
    }
    const m = Number(month.slice(-2));
    const rows = entries(m,basis);
    const expense = net(rows);
    const income = sum(rows, r => r[2] === '收入' ? r[3] : 0);
    const refund = sum(rows, r => r[2] !== '收入' && r[3] > 0 ? r[3] : 0);
    const categories = new Map();
    for (const [, , kind, value] of rows) {
      if (kind !== '收入') categories.set(kind, (categories.get(kind) || 0) - value);
    }
    // Month-end balances use actual payments even when viewing amortized expenses.
    let wealth = 4839000;
    for (let t=6; t>m; --t) wealth -= sum(entries(t,'cash'), r => r[3]);
    const debt = 489000 + (6-m)*32000;
    return {
      month, basis, income:amount(income), expense:amount(expense),
      balance:amount(income-expense), refund:amount(refund),
      netWorth:amount(wealth), assets:amount(wealth+debt), debt:amount(debt),
      trend: Array.from({length:6}, (_,i) => {
        const t=m-5+i;
        return {label:monthNo(t)+'月', value:amount(net(entries(t,basis)))};
      }),
      categories: [...categories.entries()].sort((a,b) => b[1]-a[1])
        .map(([name,value]) => ({name,value:amount(value)})),
      transactions: rows.map(([day,description,category,cents]) => ({
        date:pad(m)+'/'+pad(day), description, category, amount:amount(cents)
      })),
      bills: [[6,'云存储',18],[12,'设备分期',320],[18,'网络服务',60]]
        .map(([day,description,value])=>({
          date:pad(m+1)+'/'+pad(day),description,amount:value
        }))
    };
  }
  root.StillLedger = Object.freeze({report, months:Object.freeze(months)});
})(window);
