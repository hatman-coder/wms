from collections import defaultdict
from decimal import Decimal

from django.db.models import Q

from apps.catalog.models import Product
from apps.inventory.models import OutletStock, StockTransaction
from apps.inventory.services.stock import StockService, _d
from apps.outlets.models import CANONICAL_WAREHOUSES, Outlet


class ReportService:
    @staticmethod
    def calculated_opening(*, outlet_name: str, end_date) -> list[dict]:
        outlet = Outlet.objects.filter(name=outlet_name).first()
        if outlet is None:
            return []

        stocks = {
            row.product_id: row
            for row in OutletStock.objects.filter(outlet=outlet).select_related("product")
        }
        net = defaultdict(
            lambda: {
                "primary": Decimal("0"),
                "secondary": Decimal("0"),
                "market_return": Decimal("0"),
                "office_return": Decimal("0"),
            }
        )
        txns = StockTransaction.objects.filter(outlet=outlet, date__lt=end_date)
        for t in txns:
            key = t.type.lower().strip()
            if key == "primary":
                net[t.product_id]["primary"] += _d(t.quantity)
            elif key == "secondary":
                net[t.product_id]["secondary"] += _d(t.quantity)
            elif key == "market return":
                net[t.product_id]["market_return"] += _d(t.quantity)
            elif key == "office return":
                net[t.product_id]["office_return"] += _d(t.quantity)

        rows = []
        for pid, stock in stocks.items():
            changes = net[pid]
            opening_qty = (
                _d(stock.opening_stock)
                + changes["primary"]
                + changes["market_return"]
                - changes["secondary"]
                - changes["office_return"]
            )
            unit_dp = (
                _d(stock.opening_stock_value_dp) / max(_d(stock.opening_stock), Decimal("1"))
            )
            unit_tp = (
                _d(stock.opening_stock_value_tp) / max(_d(stock.opening_stock), Decimal("1"))
            )
            rows.append(
                {
                    "barcode": stock.product.barcode,
                    "opening_stock": opening_qty,
                    "opening_stock_value_dp": opening_qty * unit_dp,
                    "opening_stock_value_tp": opening_qty * unit_tp,
                }
            )
        return rows

    @classmethod
    def stock_movement(
        cls, *, outlet_name: str, start_date, end_date
    ) -> list[dict]:
        outlet = Outlet.objects.filter(name=outlet_name).first()
        if outlet is None:
            return []

        opening_map = {
            r["barcode"]: r
            for r in cls.calculated_opening(outlet_name=outlet_name, end_date=start_date)
        }
        txns = StockTransaction.objects.filter(
            outlet=outlet, date__gte=start_date, date__lte=end_date
        ).select_related("product")

        buckets = defaultdict(
            lambda: defaultdict(lambda: {"qty": Decimal("0"), "dp": Decimal("0"), "tp": Decimal("0")})
        )
        for t in txns:
            key = t.type.lower().replace(" ", "")
            b = buckets[t.product.barcode][key]
            b["qty"] += _d(t.quantity)
            b["dp"] += _d(t.quantity) * _d(t.dp)
            b["tp"] += _d(t.quantity) * _d(t.tp)

        barcodes = set(opening_map) | set(buckets)
        products = {
            p.barcode: p
            for p in Product.objects.filter(barcode__in=barcodes).select_related(
                "brand", "category"
            )
        }
        rows = []
        for barcode in barcodes:
            p = products.get(barcode)
            o = opening_map.get(
                barcode,
                {
                    "opening_stock": Decimal("0"),
                    "opening_stock_value_dp": Decimal("0"),
                    "opening_stock_value_tp": Decimal("0"),
                },
            )
            b = buckets[barcode]
            primary = b["primary"]["qty"]
            secondary = b["secondary"]["qty"]
            ret = b["return"]["qty"]
            market = b["marketreturn"]["qty"]
            office = b["officereturn"]["qty"]
            opening_qty = _d(o["opening_stock"])
            closing = opening_qty + primary + ret + market - secondary - office
            rows.append(
                {
                    "barcode": barcode,
                    "name": p.name if p else "",
                    "brand": p.brand.name if p and p.brand_id else "",
                    "category": p.category.name if p and p.category_id else "",
                    "opening": opening_qty,
                    "primary": primary,
                    "secondary": secondary,
                    "return": ret,
                    "market_return": market,
                    "office_return": office,
                    "closing": closing,
                }
            )
        return rows

    @classmethod
    def area_stock_movement(
        cls, *, area_type: str, area_value: str, start_date, end_date
    ) -> list[dict]:
        all_warehouses = (
            area_type.lower() == "warehouse" and str(area_value).upper() == "ALL"
        )
        if all_warehouses:
            names = list(
                dict.fromkeys(
                    list(CANONICAL_WAREHOUSES)
                    + list(Outlet.objects.values_list("name", flat=True))
                )
            )
        else:
            field_map = {"ASM": "asm", "RSM": "rsm", "Zone": "zone", "SOM": "som"}
            field = field_map.get(area_type)
            if not field:
                return []
            names = list(
                StockTransaction.objects.filter(**{field: area_value})
                .values_list("outlet__name", flat=True)
                .distinct()
            )

        combined = defaultdict(
            lambda: {
                "barcode": "",
                "name": "",
                "brand": "",
                "category": "",
                "opening": Decimal("0"),
                "primary": Decimal("0"),
                "secondary": Decimal("0"),
                "return": Decimal("0"),
                "market_return": Decimal("0"),
                "office_return": Decimal("0"),
                "closing": Decimal("0"),
            }
        )
        for name in names:
            for row in cls.stock_movement(
                outlet_name=name, start_date=start_date, end_date=end_date
            ):
                c = combined[row["barcode"]]
                c["barcode"] = row["barcode"]
                c["name"] = row["name"]
                c["brand"] = row["brand"]
                c["category"] = row["category"]
                for k in (
                    "opening",
                    "primary",
                    "secondary",
                    "return",
                    "market_return",
                    "office_return",
                    "closing",
                ):
                    c[k] += _d(row[k])
        return list(combined.values())

    @staticmethod
    def area_options() -> dict:
        qs = StockTransaction.objects.all()
        return {
            "asm": sorted({v for v in qs.values_list("asm", flat=True).distinct() if v}),
            "rsm": sorted({v for v in qs.values_list("rsm", flat=True).distinct() if v}),
            "zone": sorted({v for v in qs.values_list("zone", flat=True).distinct() if v}),
            "som": sorted({v for v in qs.values_list("som", flat=True).distinct() if v}),
            "warehouses": list(CANONICAL_WAREHOUSES),
        }
