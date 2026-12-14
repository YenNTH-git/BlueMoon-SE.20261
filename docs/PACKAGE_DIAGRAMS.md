# Biểu đồ gói BlueMoon

Tài liệu gồm các biểu đồ gói của backend `vn.edu.hust.bluemoon` (Spring Boot), vẽ theo mã nguồn hiện tại trên nhánh V23. Mỗi hình được tách nhỏ theo phân hệ để chèn vào báo cáo Word.

**Quy ước ký hiệu**

| Ký hiệu | Ý nghĩa |
| --- | --- |
| Khung vàng | Một gói Java (package) |
| `──▶` nét liền | Liên kết: lớp giữ tham chiếu được tiêm qua constructor (`private final`) |
| `- - ▶` nét đứt | Phụ thuộc: lớp import hoặc sử dụng kiểu dữ liệu của lớp/gói đích |
| `«interface»` | Interface Spring Data JPA |
| `«enumeration»` | Kiểu liệt kê, liệt kê kèm các giá trị |
| `«record»` | Java record lồng trong lớp chứa (ví dụ `AccountDtos.Create`) |

**Cách đưa vào Word:** mở file này bằng Markdown Preview của VS Code hoặc trên GitHub, rồi chụp từng hình. Cách khác: dán khối mã `mermaid` vào [mermaid.live](https://mermaid.live), chọn *Actions → PNG/SVG* để tải ảnh nét cao.

---

## Hình 1. Tổng quan các gói của hệ thống

Backend chia theo phân hệ nghiệp vụ. Trong mỗi phân hệ, các lớp tách theo tầng `controller → service → repository → entity` và gói `dto`. Gói `common` chứa thành phần dùng chung, `security` cấu hình phân quyền ở máy chủ.

```mermaid
%%{init: {'theme':'base','themeVariables':{'clusterBkg':'#FEFECE','clusterBorder':'#A80036','primaryColor':'#FFFFFF','primaryBorderColor':'#A80036','primaryTextColor':'#000000','lineColor':'#A80036','fontFamily':'Arial','fontSize':'14px'}}}%%
flowchart TB
    subgraph root["vn.edu.hust.bluemoon"]
        app["BlueMoonApplication"]
        subgraph config["config"]
            cfg["InitialAdminConfig"]
        end
        subgraph security["security"]
            sec["SecurityConfig<br/>AccountSessionFilter"]
        end
        subgraph residentportal["residentportal"]
            rp["ResidentPortalController<br/>ResidentPortalService"]
        end
        subgraph billing["billing"]
            bil["controller · service · dto<br/>entity · repository"]
        end
        subgraph housing["housing"]
            hou["controller · service · dto<br/>entity · repository"]
        end
        subgraph identity["identity"]
            idn["controller · service · dto<br/>entity · repository"]
        end
        subgraph common["common"]
            com["controller · service<br/>dto · exception"]
        end
    end

    residentportal -.-> billing
    residentportal -.-> housing
    residentportal -.-> identity
    residentportal -.-> common
    billing -.-> identity
    billing -.-> common
    housing -.-> identity
    housing -.-> common
    identity -.-> common
    security -.-> identity
    security -.-> common
```

| Gói | Trách nhiệm |
| --- | --- |
| `identity` | Đăng nhập, phiên làm việc, quản lý tài khoản ADMIN/CASHIER/USER, đăng ký thu ngân |
| `housing` | Căn hộ, hộ khẩu, nhân khẩu, phương tiện của hộ |
| `billing` | Loại phí, kỳ thu, thu phí bắt buộc, đóng góp tự nguyện, điện nước, giao dịch, báo cáo |
| `residentportal` | Cổng cư dân: xem phí, lịch sử nộp, yêu cầu thành viên, phản hồi |
| `common` | Phân trang, xuất CSV, lỗi API chuẩn hóa, trạng thái hệ thống |
| `security` | Cấu hình Spring Security, CSRF, bộ lọc kiểm tra phiên tài khoản |
| `config` | Khởi tạo tài khoản quản trị đầu tiên |

---

## Hình 2. Gói `identity` – Tài khoản và xác thực

```mermaid
%%{init: {'theme':'base','themeVariables':{'clusterBkg':'#FEFECE','clusterBorder':'#A80036','primaryColor':'#FFFFFF','primaryBorderColor':'#A80036','primaryTextColor':'#000000','lineColor':'#A80036','fontFamily':'Arial','fontSize':'14px'}}}%%
flowchart TB
    subgraph ctl["identity.controller"]
        AccountController
        AuthController
        CashierRegistrationController
    end

    subgraph svc["identity.service"]
        AccountService
        AccountDetailsService["AccountDetailsService<br/>(+ AccountPrincipal)"]
        CashierRegistrationService
    end

    subgraph dto["identity.dto"]
        LoginRequest["«record»<br/>LoginRequest"]
        subgraph accdtos["AccountDtos"]
            dCreate["«record»<br/>Create"]
            dUpdate["«record»<br/>Update"]
            dProfile["«record»<br/>Profile"]
            dPwChange["«record»<br/>PasswordChange"]
            dPwReset["«record»<br/>PasswordReset"]
            dView["«record»<br/>View"]
        end
    end

    subgraph repo["identity.repository"]
        AccountRepository["«interface»<br/>AccountRepository"]
    end

    subgraph ent["identity.entity"]
        Account
        Role["«enumeration»<br/>Account.Role<br/>―――――<br/>ADMIN<br/>CASHIER<br/>USER"]
        Status["«enumeration»<br/>Account.Status<br/>―――――<br/>ACTIVE<br/>LOCKED<br/>DELETED"]
    end

    subgraph cmn["common"]
        PageResult
        ApiException
        ApiError
    end

    subgraph jdbc["org.springframework.jdbc"]
        JdbcTemplate
    end

    AccountController --> AccountService
    AuthController --> AccountService
    CashierRegistrationController --> CashierRegistrationService
    ctl -.-> dto
    ctl -.->|AccountPrincipal| AccountDetailsService

    AccountService --> AccountRepository
    AccountDetailsService --> AccountRepository
    AccountService --> JdbcTemplate
    CashierRegistrationService --> JdbcTemplate
    AccountService -.-> dto
    svc -.-> cmn

    AccountRepository -.-> Account
    accdtos -.-> Account
    Account -.-> Role
    Account -.-> Status

    style accdtos fill:#FFFFF0
```

| Lớp | Vai trò |
| --- | --- |
| `AuthController` | Đăng nhập, đăng xuất, lấy CSRF token, xem/sửa hồ sơ cá nhân |
| `AccountController` | ADMIN tạo, sửa, khóa, xóa mềm tài khoản và đặt lại mật khẩu |
| `CashierRegistrationController` | Nộp và duyệt đơn đăng ký tài khoản thu ngân |
| `AccountDetailsService` | Nạp tài khoản cho Spring Security, cung cấp `AccountPrincipal` cho các controller khác |

---

## Hình 3. Gói `housing` – Căn hộ, hộ khẩu và nhân khẩu

```mermaid
%%{init: {'theme':'base','themeVariables':{'clusterBkg':'#FEFECE','clusterBorder':'#A80036','primaryColor':'#FFFFFF','primaryBorderColor':'#A80036','primaryTextColor':'#000000','lineColor':'#A80036','fontFamily':'Arial','fontSize':'14px'}}}%%
flowchart TB
    subgraph ctl["housing.controller"]
        ApartmentController
        HouseholdController
        HouseholdVehicleController
    end

    subgraph svc["housing.service"]
        ApartmentService
        HouseholdService
        HouseholdVehicleService
    end

    subgraph dto["housing.dto"]
        subgraph aptdtos["ApartmentDtos"]
            aCreate["«record»<br/>Create"]
            aUpdate["«record»<br/>Update"]
            aView["«record»<br/>View"]
            aDetail["«record»<br/>Detail"]
        end
        subgraph hhdtos["HouseholdDtos"]
            hResident["«record»<br/>ResidentInput"]
            hProfile["«record»<br/>ProfileInput"]
            hHead["«record»<br/>HeadInput"]
            hHousehold["«record»<br/>HouseholdInput"]
            hView["«record»<br/>ResidentView"]
        end
    end

    subgraph repo["housing.repository"]
        ApartmentRepository["«interface»<br/>ApartmentRepository"]
        HouseholdRepository["«interface»<br/>HouseholdRepository"]
        ResidentRepository["«interface»<br/>ResidentRepository"]
    end

    subgraph ent["housing.entity"]
        Apartment
        Household
        Resident
        AptStatus["«enumeration»<br/>Apartment.Status<br/>―――――<br/>OCCUPIED<br/>VACANT"]
        HRole["«enumeration»<br/>Resident.HouseholdRole<br/>―――――<br/>HEAD<br/>MEMBER<br/>TENANT"]
        RType["«enumeration»<br/>Resident.ResidencyType<br/>―――――<br/>PERMANENT<br/>TEMPORARY"]
        Verif["«enumeration»<br/>Resident.Verification<br/>―――――<br/>PENDING<br/>VERIFIED"]
    end

    subgraph ext["identity.service / common"]
        AccountPrincipal["AccountDetailsService<br/>.AccountPrincipal"]
        Common["PageResult · CsvDocument<br/>ApiException"]
    end

    subgraph jdbc["org.springframework.jdbc"]
        JdbcTemplate
    end

    ApartmentController --> ApartmentService
    HouseholdController --> HouseholdService
    HouseholdVehicleController --> HouseholdVehicleService
    ctl -.-> dto
    ctl -.-> AccountPrincipal

    ApartmentService --> ApartmentRepository
    ApartmentService --> HouseholdRepository
    ApartmentService --> ResidentRepository
    HouseholdService --> ApartmentRepository
    HouseholdService --> HouseholdRepository
    HouseholdService --> ResidentRepository
    svc --> JdbcTemplate
    svc -.-> dto
    svc -.-> Common

    ApartmentRepository -.-> Apartment
    HouseholdRepository -.-> Household
    ResidentRepository -.-> Resident
    Apartment -.-> AptStatus
    Resident -.-> HRole
    Resident -.-> RType
    Resident -.-> Verif
    aDetail -.-> hView
    aptdtos -.-> Apartment
    hhdtos -.-> Resident

    style aptdtos fill:#FFFFF0
    style hhdtos fill:#FFFFF0
```

| Lớp | Vai trò |
| --- | --- |
| `ApartmentController` / `ApartmentService` | Danh sách, chi tiết, thêm, sửa căn hộ tòa A và trạng thái ở |
| `HouseholdController` / `HouseholdService` | Hộ khẩu, nhân khẩu, chủ hộ, tạm trú/tạm vắng, dòng thời gian biến động, xuất CSV |
| `HouseholdVehicleController` / `HouseholdVehicleService` | Xem và đăng ký phương tiện (ô tô, xe máy) của hộ làm cơ sở tính phí gửi xe |

---

## Hình 4. Gói `billing` (phần 1) – Danh mục phí, kỳ thu và đóng góp

```mermaid
%%{init: {'theme':'base','themeVariables':{'clusterBkg':'#FEFECE','clusterBorder':'#A80036','primaryColor':'#FFFFFF','primaryBorderColor':'#A80036','primaryTextColor':'#000000','lineColor':'#A80036','fontFamily':'Arial','fontSize':'14px'}}}%%
flowchart TB
    subgraph ctl["billing.controller"]
        FeeTypeController
        BillingPeriodController
        CampaignController
        ContributionController
    end

    subgraph svc["billing.service"]
        FeeTypeService
        BillingPeriodService
        CampaignService
        ContributionService
        PaymentOperationService
    end

    subgraph dto["billing.dto"]
        subgraph ftdtos["FeeTypeDtos"]
            fCreate["«record»<br/>Create"]
            fUpdate["«record»<br/>Update"]
            fView["«record»<br/>View"]
        end
        subgraph bdtos["BillingDtos"]
            bRate["«record»<br/>RateInput"]
            bPeriod["«record»<br/>PeriodInput"]
            bFinal["«record»<br/>FinalizeInput"]
            bRev["«record»<br/>RevisionInput"]
        end
        PaymentInput["«record»<br/>PaymentInput"]
        Method["«enumeration»<br/>PaymentInput.Method<br/>―――――<br/>CASH<br/>TRANSFER"]
        PaymentAmountDeserializer
    end

    subgraph repo["billing.repository"]
        FeeTypeRepository["«interface»<br/>FeeTypeRepository"]
    end

    subgraph ent["billing.entity"]
        FeeType
        Nature["«enumeration»<br/>FeeType.Nature<br/>―――――<br/>MANDATORY<br/>VOLUNTARY"]
        CalcType["«enumeration»<br/>FeeType.CalculationType<br/>―――――<br/>AREA · FLAT<br/>UNCONFIGURED<br/>PARKING_CAR<br/>PARKING_MOTORBIKE<br/>UTILITY_MANUAL"]
    end

    subgraph ext["identity.service / common"]
        AccountPrincipal["AccountDetailsService<br/>.AccountPrincipal"]
        Common["PageResult · CsvDocument<br/>ApiException"]
    end

    subgraph jdbc["org.springframework.jdbc"]
        JdbcTemplate
    end

    FeeTypeController --> FeeTypeService
    BillingPeriodController --> BillingPeriodService
    CampaignController --> CampaignService
    ContributionController --> ContributionService
    ContributionController -.-> PaymentOperationService
    ContributionController -.-> PaymentInput
    ContributionController -.-> PaymentAmountDeserializer
    FeeTypeController -.-> ftdtos
    FeeTypeController -.-> bRate
    BillingPeriodController -.-> bdtos
    ctl -.-> AccountPrincipal

    FeeTypeService --> FeeTypeRepository
    ContributionService --> PaymentOperationService
    FeeTypeService -.-> ftdtos
    BillingPeriodService -.-> bdtos
    ContributionService -.-> PaymentInput
    svc --> JdbcTemplate
    svc -.-> Common

    FeeTypeRepository -.-> FeeType
    ftdtos -.-> FeeType
    PaymentInput -.-> Method
    FeeType -.-> Nature
    FeeType -.-> CalcType

    style ftdtos fill:#FFFFF0
    style bdtos fill:#FFFFF0
```

| Lớp | Vai trò |
| --- | --- |
| `FeeTypeController` / `FeeTypeService` | Danh mục loại phí bắt buộc/tự nguyện, cách tính và đơn giá |
| `BillingPeriodController` / `BillingPeriodService` | Mở kỳ thu, sinh khoản phải nộp, chốt kỳ, điều chỉnh |
| `CampaignController` / `CampaignService` | Đợt vận động đóng góp tự nguyện |
| `ContributionController` / `ContributionService` | Ghi nhận khoản đóng góp của hộ, dùng chung `PaymentOperationService` |

---

## Hình 5. Gói `billing` (phần 2) – Thu phí, giao dịch và báo cáo

```mermaid
%%{init: {'theme':'base','themeVariables':{'clusterBkg':'#FEFECE','clusterBorder':'#A80036','primaryColor':'#FFFFFF','primaryBorderColor':'#A80036','primaryTextColor':'#000000','lineColor':'#A80036','fontFamily':'Arial','fontSize':'14px'}}}%%
flowchart TB
    subgraph ctl["billing.controller"]
        MandatoryCollectionController
        PaymentOperationController
        TransactionHistoryController
        ReportingController
    end

    subgraph svc["billing.service"]
        MandatoryCollectionService["MandatoryCollectionService<br/>(Charge, Payment, Receipt...)"]
        UtilityChargeService
        PaymentOperationService["PaymentOperationService<br/>(Result)"]
        TransactionHistoryService["TransactionHistoryService<br/>(Filter, PaymentRow, Detail...)"]
        ReportingService["ReportingService<br/>(FeeReport, Fund, Dashboard...)"]
        CampaignService
    end

    subgraph dto["billing.dto"]
        PaymentInput["«record»<br/>PaymentInput"]
    end

    subgraph ext["identity.service / common"]
        AccountPrincipal["AccountDetailsService<br/>.AccountPrincipal"]
        Common["PageResult · CsvDocument<br/>ApiException"]
    end

    subgraph jdbc["org.springframework.jdbc"]
        JdbcTemplate
        TransactionTemplate
    end

    MandatoryCollectionController --> MandatoryCollectionService
    MandatoryCollectionController --> UtilityChargeService
    MandatoryCollectionController -.-> PaymentInput
    MandatoryCollectionController -.-> PaymentOperationService
    PaymentOperationController --> PaymentOperationService
    TransactionHistoryController --> TransactionHistoryService
    ReportingController --> ReportingService
    ctl -.-> AccountPrincipal

    MandatoryCollectionService --> PaymentOperationService
    UtilityChargeService --> MandatoryCollectionService
    ReportingService --> CampaignService
    ReportingService --> TransactionHistoryService
    MandatoryCollectionService -.-> PaymentInput
    MandatoryCollectionService --> TransactionTemplate
    svc --> JdbcTemplate
    svc -.-> Common
```

| Lớp | Vai trò |
| --- | --- |
| `MandatoryCollectionController` / `MandatoryCollectionService` | Danh sách khoản phải nộp, thu phí bắt buộc, lịch sử và biên nhận |
| `UtilityChargeService` | Nhập chỉ số/số tiền điện, nước, internet cho từng hộ |
| `PaymentOperationController` / `PaymentOperationService` | Quản lý mã thao tác thu (idempotency key): khóa khi ghi nhận, tra cứu kết quả, đóng thao tác chưa ghi nhận để tránh thu trùng |
| `TransactionHistoryController` / `TransactionHistoryService` | Tra cứu, lọc, xem chi tiết và xuất CSV giao dịch |
| `ReportingController` / `ReportingService` | Báo cáo theo phí, theo tháng, quỹ đóng góp, dashboard ADMIN và CASHIER |

---

## Hình 6. Gói `residentportal` – Cổng cư dân

```mermaid
%%{init: {'theme':'base','themeVariables':{'clusterBkg':'#FEFECE','clusterBorder':'#A80036','primaryColor':'#FFFFFF','primaryBorderColor':'#A80036','primaryTextColor':'#000000','lineColor':'#A80036','fontFamily':'Arial','fontSize':'14px'}}}%%
flowchart TB
    subgraph rp["residentportal"]
        ResidentPortalController
        ResidentPortalService
        subgraph nested["Kiểu lồng trong ResidentPortalService"]
            MemberInput["«record»<br/>MemberInput"]
            FeedbackInput["«record»<br/>FeedbackInput"]
            ReviewInput["«record»<br/>ReviewInput"]
            ProvisionInput["«record»<br/>ProvisionInput"]
            LockInput["«record»<br/>LockInput"]
            MemberRole["«enumeration»<br/>MemberRole<br/>―――――<br/>MEMBER<br/>TENANT"]
            Decision["«enumeration»<br/>Decision<br/>―――――<br/>APPROVED<br/>REJECTED"]
            RequestStatus["«enumeration»<br/>RequestStatus<br/>―――――<br/>PENDING<br/>APPROVED<br/>REJECTED"]
        end
    end

    subgraph idsvc["identity.service"]
        AccountService
        AccountPrincipal["AccountDetailsService<br/>.AccountPrincipal"]
    end

    subgraph iddto["identity.dto"]
        AccCreate["AccountDtos.Create"]
    end

    subgraph hsvc["housing.service"]
        HouseholdService
    end

    subgraph hdto["housing.dto / housing.entity"]
        ResidentInput["HouseholdDtos.ResidentInput"]
        ResEnums["Resident.HouseholdRole<br/>Resident.ResidencyType"]
    end

    subgraph bsvc["billing.service"]
        MandatoryCollectionService
        TransactionHistoryService
        CampaignService
    end

    subgraph cmn["common"]
        Common["PageResult · ApiException"]
    end

    ResidentPortalController --> ResidentPortalService
    ResidentPortalController --> AccountService
    ResidentPortalController -.-> nested
    ResidentPortalController -.-> AccountPrincipal

    ResidentPortalService --> AccountService
    ResidentPortalService --> HouseholdService
    ResidentPortalService --> MandatoryCollectionService
    ResidentPortalService --> TransactionHistoryService
    ResidentPortalService --> CampaignService
    ResidentPortalService -.-> AccCreate
    ResidentPortalService -.-> ResidentInput
    ResidentPortalService -.-> ResEnums
    rp -.-> cmn

    style nested fill:#FFFFF0
```

`ResidentPortalService` là lớp điều phối: tài khoản USER chỉ thấy dữ liệu hộ của mình, còn nghiệp vụ được ủy quyền cho các service của `identity`, `housing` và `billing`.

---

## Hình 7. Gói `common`, `security` và `config` – Hạ tầng dùng chung

```mermaid
%%{init: {'theme':'base','themeVariables':{'clusterBkg':'#FEFECE','clusterBorder':'#A80036','primaryColor':'#FFFFFF','primaryBorderColor':'#A80036','primaryTextColor':'#000000','lineColor':'#A80036','fontFamily':'Arial','fontSize':'14px'}}}%%
flowchart TB
    subgraph sec["security"]
        SecurityConfig
        AccountSessionFilter
    end

    subgraph cfg["config"]
        InitialAdminConfig
    end

    subgraph cctl["common.controller"]
        SystemStatusController
    end

    subgraph csvc["common.service"]
        SystemStatusService
    end

    subgraph cdto["common.dto"]
        ApiError["«record»<br/>ApiError"]
        PageResult["«record»<br/>PageResult"]
        CsvDocument
    end

    subgraph cexc["common.exception"]
        ApiException
        ApiExceptionHandler["ApiExceptionHandler<br/>«RestControllerAdvice»"]
    end

    subgraph idn["identity"]
        AccountRepository["«interface»<br/>AccountRepository"]
        AccountPrincipal["AccountDetailsService<br/>.AccountPrincipal"]
    end

    subgraph spring["org.springframework"]
        JdbcTemplate
        PasswordEncoder["«interface»<br/>PasswordEncoder"]
    end

    SecurityConfig -.->|tạo| AccountSessionFilter
    SecurityConfig -.-> AccountRepository
    SecurityConfig -.-> ApiError
    AccountSessionFilter --> AccountRepository
    AccountSessionFilter -.-> AccountPrincipal

    InitialAdminConfig -.-> JdbcTemplate
    InitialAdminConfig -.-> PasswordEncoder

    SystemStatusController --> SystemStatusService
    SystemStatusService --> JdbcTemplate
    ApiExceptionHandler -.-> ApiException
    ApiExceptionHandler -.-> ApiError
    PageResult -.-> ApiException
```

| Lớp | Vai trò |
| --- | --- |
| `SecurityConfig` | Phân quyền theo vai trò ở máy chủ, CSRF, phiên, trả `ApiError` khi 401/403 |
| `AccountSessionFilter` | Mỗi request kiểm tra tài khoản còn hoạt động và đúng phiên bản xác thực, đăng xuất nếu bị khóa, xóa hoặc đổi mật khẩu |
| `InitialAdminConfig` | Khi bật `bluemoon.bootstrap-admin`, tạo ADMIN đầu tiên từ `BLUEMOON_ADMIN_LOGIN`/`BLUEMOON_ADMIN_PASSWORD` nếu CSDL chưa có ADMIN |
| `ApiExceptionHandler` | Chuyển `ApiException` và lỗi kiểm tra dữ liệu thành `ApiError` thống nhất |
| `PageResult` / `CsvDocument` | Kết quả phân trang và dựng file CSV (UTF-8 BOM) dùng chung |
| `SystemStatusController` / `SystemStatusService` | Kiểm tra tình trạng ứng dụng và kết nối CSDL |
