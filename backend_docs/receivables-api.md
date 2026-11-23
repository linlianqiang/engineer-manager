> 后续新增projectId关联、CSV导出和/api/bills、/api/receipts兼容入口，详见 [完整业务接口](business-api.md)。

# 项目回款 API

前缀 `/api/receivables`，沿用 JWT Bearer Token 和 `{code,message,data}`。业务错误见 code（400/404/409），沿用现有项目 HTTP 响应约定。

| 方法 | 路径 | 用途 |
|---|---|---|
| GET | / | 列表，参数 name/property 模糊匹配、owner 精确匹配、tab=all/unpaid/due、page=1、size=10（最大100） |
| GET | /{id} | 账期详情 |
| POST | / | 新增账期 |
| PUT | /{id} | 全量更新账期 |
| DELETE | /{id} | 删除账期，有回款时拒绝 |
| GET | /receipts?bill=1 | 回款列表，bill 可选 |
| GET | /receipts/{id} | 回款详情 |
| POST | /receipts | 新增回款 |
| PUT | /receipts/{id} | 全量更新回款 |
| DELETE | /receipts/{id} | 删除回款 |

列表 data 包含 items、total、page、size、summary。summary 为整个筛选集的 unpaid（已开票未回款）、bad（烂账）、due（未开票且服务结束日期已过或结算方式包含“先付”）金额。与预览相同，汇总按应收金额计算，回款流水不自动修改手工状态。

账期字段与 preview 对应：name 项目名称、company 所属公司、property 物业、owner 负责人、amount 应收金额、net 扣费到账金额、quarter 账期、start/end 服务日期、status 原始状态、invoice 开票日期、due 付款到期日、account 账户类型、method 付款方式、follow 跟进/回款日期、bad 烂账标记、note 备注。金额使用 DECIMAL(18,2)，日期 YYYY-MM-DD。新增/更新必填 name、amount、status；status 支持 已回款/已开票/已开票未回款/未开票/已填开收据/未知。

新增账期示例：
```json
{"name":"示例项目","company":"港安","amount":12000,"status":"未开票","quarter":"第一季度","due":"2026-12-01","bad":false}
```
新增回款示例：
```json
{"bill":1,"amount":3000,"date":"2026-11-19","method":"银行转账","reference":"凭证001","note":"部分回款"}
```
回款金额必须大于0，bill 必须存在。历史“已回款”不等于可确认的实际流水，因此导入只创建应收账期。

## 清洗与导入

执行 `python3 scripts/clean_receivables.py <CSV路径>`，输出 data/receivables.json 和 data/import-report.json。剔除标题、空行、汇总、无项目名行，不猜测缺失值；不合规范的日期/金额置空并记录问题，sourceRaw 保留原始15列。未将疑似重复账期自动合并，避免误删真实记录。

执行：
```sh
mvn -Dmaven.compiler.source=17 -Dmaven.compiler.target=17 spring-boot:run -Dspring-boot.run.arguments="--receivables.import-file=data/receivables.json"
```
导入事务整体提交，以源文件 SHA256+行号唯一键实现同一文件重复执行不重复插入。修改源文件后的再次导入视为新批次，须先人工核对。正常启动不带 import-file 参数。数据库表 project_receivable、project_receipt 由 JPA 建立；未与现有 fire_project 强行关联，避免同名项目错配。当前沿用系统 JWT 登录限制，没有额外引入角色权限策略。

### 已到期未开票筛选

回款管理新增“已到期未开票”标签，列表与导出均传递 `tab=due`。服务端应在分页前筛选：`status === "未开票" && (method 包含 "先付" || 当前时间 > end 当天结束时间)`。日期按 Asia/Shanghai 解释；服务结束当天不计入已过期，空或无效结束日期仅在付款方式包含“先付”时入选。其他查询条件继续叠加，total 和汇总按完整筛选集计算。此仓库不包含后端实现，接口端需同步此规则。
