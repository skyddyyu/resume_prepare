# 如何使用 Metafields 高效管理产品信息？

## 问题

Shopify 店里有多款耳机，每款的续航和防水等级都不同。怎样让运营在后台统一维护这些参数，同时让商品页自动显示当前商品的规格？

## 回答

把产品元字段（Metafields）想成商品表里**自己加的列**。字段定义决定列名和能填什么，每款耳机有自己的一行。同一个商品模板会读取当前商品那一行的数据。

1. **先建字段。** 在 Shopify 后台进入「设置 → 元字段和元对象 → 产品 → 添加定义」。为这个例子建两列。续航用整数，单位固定为小时，可以设置最小值 `1`。防水等级用单行文本，可以把可选值限制为实际使用的等级。 [创建自定义元字段定义](https://help.shopify.com/zh-CN/manual/custom-data/metafields/metafield-definitions/creating-custom-metafield-definitions)

   | 字段 | 命名空间和键 | 类型 | 耳机 A | 耳机 B |
   | --- | --- | --- | --- | --- |
   | 续航（小时） | `custom.battery_life_hours` | 整数 | `8` | `12` |
   | 防水等级 | `custom.water_resistance` | 单行文本 | `IP55` | `IP67` |

2. **给商品填值。** 打开商品详情，在「产品元字段」里填入对应参数并保存。几十款商品要一起录入时，在商品列表勾选它们，打开批量编辑器，再从「列」里选中这两个元字段，就能像填表一样逐行录入。 [批量编辑元字段](https://help.shopify.com/zh-CN/manual/custom-data/metafields/bulk-edit-metafields)

3. **把字段接到商品页。** 在主题编辑器打开这两款耳机共用的商品模板。在支持动态源的文本块中，写上「续航」，插入「续航（小时）」动态源，再补上「小时」。用同样的方式绑定防水等级。预览耳机 A 会看到「续航 8 小时 · IP55」，切换到耳机 B 就会看到「续航 12 小时 · IP67」。 [在在线商店中显示元字段](https://help.shopify.com/zh-CN/manual/custom-data/metafields/displaying-metafields-on-your-online-store)

比如耳机 B 的标称续航更新为 14 小时，运营只需把它的续航字段改成 `14`。商品页上绑定了这个字段的位置都会显示新值，新款耳机也可以直接填值复用同一个模板。
