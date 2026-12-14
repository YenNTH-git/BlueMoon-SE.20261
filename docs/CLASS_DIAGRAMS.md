# Biểu đồ lớp BlueMoon

Các biểu đồ lớp dưới đây vẽ theo mã nguồn backend `vn.edu.hust.bluemoon` hiện tại. Mỗi phân hệ có một hình riêng để dễ chèn vào báo cáo Word. Phần tổng quan gói xem tại [PACKAGE_DIAGRAMS.md](PACKAGE_DIAGRAMS.md).

**Quy ước ký hiệu**

| Ký hiệu | Ý nghĩa |
| --- | --- |
| `-` / `+` / `~` / `#` | Thành phần private / public / package-private / protected; gạch chân là static |
| `──▶` nét liền | Liên kết: lớp giữ tham chiếu tới lớp đích (field được tiêm qua constructor hoặc quan hệ JPA) |
| `- - ▶` nét đứt | Phụ thuộc: lớp dùng kiểu dữ liệu của lớp đích trong tham số hoặc kết quả trả về |
| `◁──` nét liền, đầu tam giác rỗng | Kế thừa (`extends`) |
| `◁- -` nét đứt, đầu tam giác rỗng | Hiện thực interface (`implements`) |
| `«Controller»`, `«Service»`... | Vai trò của lớp trong kiến trúc Spring |

Để rút gọn hình, tham số `page, size` (phân trang) và `actor` (id hoặc `AccountPrincipal` của người thao tác) được viết tắt. `Map` là `Map<String, Object>` trả về dạng JSON.

**Cách đưa vào Word:** mở file bằng Markdown Preview của VS Code hoặc trên GitHub, rồi chụp từng hình. Cách khác: dán khối mã `mermaid` vào [mermaid.live](https://mermaid.live), chọn *Actions → PNG/SVG* để tải ảnh nét cao.

---

## Hình 1. Mô hình miền (các entity JPA)

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#FEFECE','primaryBorderColor':'#A80036','primaryTextColor':'#000000','lineColor':'#A80036','fontFamily':'Arial','fontSize':'14px'}}}%%
classDiagram
    direction LR

    class Account {
        <<Entity>>
        -Long id
        -String login
        -String passwordHash
        -String displayName
        -String contact
        -Role role
        -Status status
        -Long createdBy
        -long authRevision
        -Instant deletedAt
        +setStatus(Status status) void
        +delete(Instant timestamp) void
        +changePassword(String hash) void
        +rename(String name) void
        +setContact(String value) void
        +isActive() boolean
    }
    class AccRole["Account.Role"] {
        <<enumeration>>
        ADMIN
        CASHIER
        USER
    }
    class AccStatus["Account.Status"] {
        <<enumeration>>
        ACTIVE
        LOCKED
        DELETED
    }

    class Apartment {
        <<Entity>>
        -Long id
        -String code
        -String tower
        -int floor
        -BigDecimal areaM2
        -boolean active
        -Status occupancyStatus
        +setStatus(Status status) void
    }
    class AptStatus["Apartment.Status"] {
        <<enumeration>>
        OCCUPIED
        VACANT
    }

    class Household {
        <<Entity>>
        -Long id
        -Apartment apartment
        -String label
        -LocalDate startedOn
        -LocalDate endedOn
        -Long headResidentId
        +setHead(Long residentId) void
        +end(LocalDate date) void
        +rename(String name) void
    }

    class Resident {
        <<Entity>>
        -Long id
        -Household household
        -String fullName
        -String residentCode
        -String phone
        -HouseholdRole householdRole
        -ResidencyType residencyType
        -Verification verificationStatus
        -Instant deletedAt
        -String currentStatus
        -String effectiveStatus
        +verify() void
        +delete(Instant timestamp) void
        +updateProfile(String name, String phone, ResidencyType type) void
        +setRole(HouseholdRole role) void
        +setCurrentStatus(String status) void
        +effectiveStatus() String
    }
    class HouseholdRole["Resident.HouseholdRole"] {
        <<enumeration>>
        HEAD
        MEMBER
        TENANT
    }
    class ResidencyType["Resident.ResidencyType"] {
        <<enumeration>>
        PERMANENT
        TEMPORARY
    }
    class Verification["Resident.Verification"] {
        <<enumeration>>
        PENDING
        VERIFIED
    }

    class FeeType {
        <<Entity>>
        -Long id
        -String code
        -String name
        -Nature nature
        -boolean active
        -String description
        -String unit
        -CalculationType calculationType
        +update(String name, String description, String unit, CalculationType type, boolean active) void
    }
    class Nature["FeeType.Nature"] {
        <<enumeration>>
        MANDATORY
        VOLUNTARY
    }
    class CalculationType["FeeType.CalculationType"] {
        <<enumeration>>
        AREA
        FLAT
        UNCONFIGURED
        PARKING_CAR
        PARKING_MOTORBIKE
        UTILITY_MANUAL
        +parking() boolean
    }

    Account --> AccRole : role
    Account --> AccStatus : status
    Household "0..*" --> "1" Apartment : apartment
    Resident "0..*" --> "1" Household : household
    Household ..> Resident : headResidentId
    Apartment --> AptStatus : occupancyStatus
    Resident --> HouseholdRole
    Resident --> ResidencyType
    Resident --> Verification
    FeeType --> Nature
    FeeType --> CalculationType
```

Một căn hộ có nhiều hộ theo thời gian (mỗi lúc chỉ một hộ có `endedOn = null`), một hộ có nhiều nhân khẩu, và `headResidentId` trỏ tới chủ hộ. Các bảng nghiệp vụ thu phí như kỳ thu, khoản phải nộp, giao dịch, đợt đóng góp được truy cập bằng `JdbcTemplate` trong tầng service nên không có lớp entity (xem ERD trong tài liệu CSDL).

---

## Hình 2. Phân hệ `identity` – Tài khoản và xác thực

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#FEFECE','primaryBorderColor':'#A80036','primaryTextColor':'#000000','lineColor':'#A80036','fontFamily':'Arial','fontSize':'14px'}}}%%
classDiagram
    direction TB

    class AuthController {
        <<Controller>>
        -AccountService accounts
        -AuthenticationManager authenticationManager
        +csrf() CsrfResponse
        +login(LoginRequest input) Profile
        +logout() void
    }
    class AccountController {
        <<Controller>>
        -AccountService accounts
        +list(search, status, page, size) PageResult~View~
        +create(Create input, actor) View
        +detail(long id) View
        +update(long id, Update input, actor) View
        +delete(long id, actor) void
        +resetPassword(long id, PasswordReset input, actor) void
        +profile(actor) Profile
        +updateProfile(actor, ProfileUpdate input) Profile
        +changePassword(actor, PasswordChange input) void
    }
    class CashierRegistrationController {
        <<Controller>>
        -CashierRegistrationService service
        +buildings() List~Map~
        +register(Application input) void
        +queue(Status status, page, size) PageResult~Map~
        +review(long id, Review input, actor) void
    }

    class AccountService {
        <<Service>>
        -JdbcTemplate jdbc
        -AccountRepository accounts
        -PasswordEncoder encoder
        +list(search, status, page, size) PageResult~View~
        +create(Create input, actor) View
        +createHouseholdAccount(Create input, actor) View
        +setHouseholdAccountStatus(long id, boolean locked, actor) void
        +detail(long id) View
        +update(long id, Update input, actor) View
        +delete(long id, actor) void
        +resetPassword(long id, PasswordReset input, actor) void
        +profile(actor) Profile
        +updateProfile(actor, ProfileUpdate input) Profile
        +changePassword(actor, PasswordChange input) void
    }
    class AccountDetailsService {
        <<Service>>
        -AccountRepository accounts
        +loadUserByUsername(String login) UserDetails
    }
    class AccountPrincipal {
        -long id
        -long revision
        +id() long
        +revision() long
    }
    class CashierRegistrationService {
        <<Service>>
        -JdbcTemplate jdbc
        -PasswordEncoder encoder
        +buildings() List~Map~
        +submit(Application input) void
        +list(Status status, page, size) PageResult~Map~
        +review(long id, Review input, long reviewer) void
    }

    class AccountRepository {
        <<interface>>
        +findByLogin(String login) Optional~Account~
        +existsByLogin(String login) boolean
        +lockById(long id) Optional~Account~
    }
    class JpaRepository["JpaRepository (Account, Long)"] {
        <<interface>>
    }
    class UserDetailsService {
        <<interface>>
    }
    class User["Spring Security User"]
    class Account {
        <<Entity>>
    }

    class AccountDtos {
        <<DTO>>
        Create
        Update
        Profile
        ProfileUpdate
        PasswordChange
        PasswordReset
        View
    }
    class LoginRequest {
        <<record>>
        +String login
        +String password
    }

    AuthController --> AccountService
    AccountController --> AccountService
    CashierRegistrationController --> CashierRegistrationService
    AuthController ..> LoginRequest
    AccountController ..> AccountDtos
    AccountService ..> AccountDtos
    AccountService --> AccountRepository
    AccountDetailsService --> AccountRepository
    AccountDetailsService ..> AccountPrincipal : tạo
    AccountController ..> AccountPrincipal
    AccountService ..> AccountPrincipal
    UserDetailsService <|.. AccountDetailsService
    User <|-- AccountPrincipal
    JpaRepository <|-- AccountRepository
    AccountRepository ..> Account
    AccountDtos ..> Account
```

`AccountPrincipal` là lớp lồng tĩnh trong `AccountDetailsService`, đại diện tài khoản đang đăng nhập và được truyền vào các controller của mọi phân hệ qua `@AuthenticationPrincipal`.

---

## Hình 3. Phân hệ `housing` – Căn hộ, hộ khẩu và nhân khẩu

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#FEFECE','primaryBorderColor':'#A80036','primaryTextColor':'#000000','lineColor':'#A80036','fontFamily':'Arial','fontSize':'14px'}}}%%
classDiagram
    direction TB

    class ApartmentController {
        <<Controller>>
        -ApartmentService apartments
        +list(search, floor, status, page, size) PageResult~View~
        +detail(long id) Detail
        +options() List~String~
        +create(Create input, actor) Detail
        +update(long id, Update input, actor) Detail
    }
    class HouseholdController {
        <<Controller>>
        -HouseholdService households
        +residents(filters, page, size) PageResult~ResidentView~
        +detail(long id) ResidentView
        +addResident(ResidentInput input, actor) ResidentView
        +update(long id, ProfileInput input, actor) ResidentView
        +verify(long id, actor) ResidentView
        +delete(long id, actor) void
        +record(long id, Event input, actor) Map
        +export(apartmentCode, status, actor) CSV
        +households(search, active, page, size) PageResult~HouseholdView~
        +household(long id) HouseholdView
        +rename(long id, HouseholdInput input, actor) HouseholdView
        +head(long id, HeadInput input, actor) HouseholdView
        +history(long id, page, size) Timeline
    }
    class HouseholdVehicleController {
        <<Controller>>
        -HouseholdVehicleService vehicles
        +list(apartmentCode, page, size) PageResult~Map~
        +register(Registration input, actor) Map
    }

    class ApartmentService {
        <<Service>>
        -ApartmentRepository apartments
        -HouseholdRepository households
        -ResidentRepository residents
        -JdbcTemplate jdbc
        +list(search, floor, status, page, size) PageResult~View~
        +detail(long id) Detail
        +codes() List~String~
        +create(Create input, actor) Detail
        +update(long id, Update input, actor) Detail
    }
    class HouseholdService {
        <<Service>>
        -HouseholdRepository households
        -ResidentRepository residents
        -ApartmentRepository apartments
        -JdbcTemplate jdbc
        +residents(filters, page, size) PageResult~ResidentView~
        +export(apartmentCode, status, actor) CsvDocument
        +detail(long id) ResidentView
        +addResident(ResidentInput input, actor) ResidentView
        +update(long id, ProfileInput input, actor) ResidentView
        +verify(long id, actor) ResidentView
        +delete(long id, actor) void
        +listHouseholds(search, active, page, size) PageResult~HouseholdView~
        +household(long id) HouseholdView
        +rename(long id, HouseholdInput input, actor) HouseholdView
        +changeHead(long id, long residentId, actor) HouseholdView
        +history(long id, page, size) Timeline
        +record(long id, EventType type, LocalDate start, LocalDate end, actor) Map
    }
    class HouseholdVehicleService {
        <<Service>>
        -JdbcTemplate jdbc
        +list(apartmentCode, page, size) PageResult~Map~
        +register(apartmentCode, type, plate, actor) Map
    }

    class ApartmentRepository {
        <<interface>>
        +codes() List~String~
        +lockById(long id) Optional~Apartment~
        +lockByCode(String code) Optional~Apartment~
    }
    class HouseholdRepository {
        <<interface>>
        +findAll(Specification filter, Pageable page) Page~Household~
        +lockById(long id) Optional~Household~
        +findApartmentId(long id) Optional~Long~
        +latestEnd(long apartmentId) Optional~LocalDate~
        +findByApartmentIdAndEndedOnIsNull(long apartmentId) Optional~Household~
    }
    class ResidentRepository {
        <<interface>>
        +findAll(Specification filter, Pageable page) Page~Resident~
        +currentMembers(List~Long~ apartmentIds) List~Resident~
        +countCurrentMembers(long apartmentId) long
        +findVisible(long id) Optional~Resident~
        +apartmentOfCurrent(long id) Optional~Long~
        +lockCurrent(long id) Optional~Resident~
        +lockMember(long id, long householdId) Optional~Resident~
    }

    class Apartment {
        <<Entity>>
    }
    class Household {
        <<Entity>>
    }
    class Resident {
        <<Entity>>
    }
    class ApartmentDtos {
        <<DTO>>
        Create
        Update
        View
        Detail
    }
    class HouseholdDtos {
        <<DTO>>
        ResidentInput
        ProfileInput
        HeadInput
        HouseholdInput
        ResidentView
    }

    ApartmentController --> ApartmentService
    HouseholdController --> HouseholdService
    HouseholdVehicleController --> HouseholdVehicleService
    ApartmentController ..> ApartmentDtos
    HouseholdController ..> HouseholdDtos
    ApartmentService --> ApartmentRepository
    ApartmentService --> HouseholdRepository
    ApartmentService --> ResidentRepository
    HouseholdService --> ApartmentRepository
    HouseholdService --> HouseholdRepository
    HouseholdService --> ResidentRepository
    ApartmentService ..> ApartmentDtos
    HouseholdService ..> HouseholdDtos
    ApartmentDtos ..> HouseholdDtos : Detail dùng ResidentView
    ApartmentRepository ..> Apartment
    HouseholdRepository ..> Household
    ResidentRepository ..> Resident
```

Ba repository đều kế thừa `JpaRepository` và `JpaSpecificationExecutor`. Các phương thức `lock...` dùng khóa ghi (`PESSIMISTIC_WRITE`) để tránh hai người cùng sửa một căn hộ, hộ hoặc nhân khẩu.

---

## Hình 4. Phân hệ `billing` (phần 1) – Loại phí, kỳ thu và đợt đóng góp

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#FEFECE','primaryBorderColor':'#A80036','primaryTextColor':'#000000','lineColor':'#A80036','fontFamily':'Arial','fontSize':'14px'}}}%%
classDiagram
    direction TB

    class FeeTypeController {
        <<Controller>>
        -FeeTypeService types
        +list(code, search, nature, active, page, size) PageResult~View~
        +detail(long id) View
        +create(Create input, actor) View
        +update(long id, Update input) View
        +rates(long typeId, page, size) PageResult~Map~
        +addRate(long typeId, RateInput input, actor) Map
    }
    class BillingPeriodController {
        <<Controller>>
        -BillingPeriodService billing
        +periods(month, page, size) PageResult~Map~
        +period(long id) Map
        +create(PeriodInput input, actor) Map
        +regenerate(long id, RevisionInput input, actor) Map
        +finalizePeriod(long id, FinalizeInput input, actor) Map
        +charges(long id, apartmentCode, page, size) PageResult~Map~
        +issues(long id, page, size) PageResult~Map~
        +notices(long id, apartmentCode, page, size) PageResult~Map~
        +notice(long id, long householdId, boolean preview) Map
        +export(long id, apartmentCode) CSV
    }
    class CampaignController {
        <<Controller>>
        -CampaignService campaigns
        +list(page, size) PageResult~Map~
        +detail(long id) Map
        +history(long id, page, size) PageResult~Map~
        +create(Create input, actor) Map
        +close(long id, actor) void
    }

    class FeeTypeService {
        <<Service>>
        -FeeTypeRepository types
        -JdbcTemplate jdbc
        -NamedParameterJdbcTemplate namedJdbc
        +list(code, search, nature, active, page, size) PageResult~View~
        +create(Create input, actor) View
        +update(long id, Update input) View
        +detail(long id) View
        +rates(long typeId, page, size) PageResult~Map~
        +addRate(long typeId, RateInput input, actor) Map
    }
    class BillingPeriodService {
        <<Service>>
        -JdbcTemplate jdbc
        +list(YearMonth month, page, size) PageResult~Map~
        +detail(long id) Map
        +create(PeriodInput input, actor) Map
        +regenerate(long id, long revision, actor) Map
        +finalizePeriod(long id, long revision, boolean acceptWarnings, actor) Map
        +charges(long id, apartmentCode, page, size) PageResult~Map~
        +issues(long id, page, size) PageResult~Map~
        +notices(long id, apartmentCode, page, size) PageResult~Map~
        +notice(long id, long householdId, boolean preview) Map
        +exportNotices(long id, apartmentCode) CsvDocument
    }
    class CampaignService {
        <<Service>>
        -JdbcTemplate jdbc
        +list(page, size) PageResult~Map~
        +openForResidents(page, size) PageResult~Map~
        +detail(long id) Map
        +history(long id, page, size) PageResult~Map~
        +create(title, purpose, BigDecimal target, LocalDate end, actor) Map
        +close(long id, actor) void
        +expireCampaigns() void
    }

    class FeeTypeRepository {
        <<interface>>
        +lockById(long id) Optional~FeeType~
    }
    class FeeType {
        <<Entity>>
    }
    class FeeTypeDtos {
        <<DTO>>
        Create
        Update
        View
    }
    class BillingDtos {
        <<DTO>>
        RateInput
        PeriodInput
        FinalizeInput
        RevisionInput
    }

    FeeTypeController --> FeeTypeService
    BillingPeriodController --> BillingPeriodService
    CampaignController --> CampaignService
    FeeTypeController ..> FeeTypeDtos
    FeeTypeController ..> BillingDtos : RateInput
    BillingPeriodController ..> BillingDtos
    FeeTypeService --> FeeTypeRepository
    FeeTypeService ..> FeeTypeDtos
    FeeTypeService ..> BillingDtos : RateInput
    BillingPeriodService ..> BillingDtos
    FeeTypeRepository ..> FeeType
    FeeTypeDtos ..> FeeType
```

`finalizePeriod` và `regenerate` nhận `revision` để phát hiện kỳ thu đã bị người khác thay đổi. `CampaignService.expireCampaigns()` tự đóng các đợt đóng góp đã quá hạn.

---

## Hình 5. Phân hệ `billing` (phần 2) – Thu phí, đóng góp, giao dịch và báo cáo

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#FEFECE','primaryBorderColor':'#A80036','primaryTextColor':'#000000','lineColor':'#A80036','fontFamily':'Arial','fontSize':'14px'}}}%%
classDiagram
    direction TB

    class MandatoryCollectionController {
        <<Controller>>
        -MandatoryCollectionService collection
        -UtilityChargeService utilities
        +createUtility(Input input, actor) Charge
        +list(filters, page, size) ChargePage
        +feeOptions() List~FeeOption~
        +detail(long id) Charge
        +history(long id, page, size) PageResult~History~
        +collect(long id, UUID key, PaymentInput input, actor) Payment
    }
    class ContributionController {
        <<Controller>>
        -ContributionService contributions
        +household(String apartmentCode) Map
        +receive(UUID operationId, Contribution input, actor) Payment
    }
    class PaymentOperationController {
        <<Controller>>
        -PaymentOperationService operations
        +lookup(UUID key, actor) Result
        +close(UUID key, actor) Result
    }
    class TransactionHistoryController {
        <<Controller>>
        -TransactionHistoryService history
        +list(Filter filter, page, size) PageResult~PaymentRow~
        +export(Filter filter) CSV
        +detail(long id, page, size) Detail
        +receipt(long id) PaymentRow
    }
    class ReportingController {
        <<Controller>>
        -ReportingService reports
        +dashboard(Authentication auth, YearMonth month) Object
        +fees(FeeFilter filter, page, size) FeeReport
        +campaigns() List~Fund~
        +residency() Residency
        +export(ReportKind kind, FeeFilter filter) CSV
    }

    class MandatoryCollectionService {
        <<Service>>
        -JdbcTemplate jdbc
        -PaymentOperationService operations
        -TransactionTemplate transactions
        +list(apartmentCode, month, feeTypeId, status, page, size) ChargePage
        +feeOptions() List~FeeOption~
        +detail(long chargeId) Charge
        +detailForHousehold(long chargeId, long householdId) Charge
        +history(long chargeId, page, size) PageResult~History~
        +collect(long chargeId, PaymentInput input, UUID key, actor) Receipt
    }
    class UtilityChargeService {
        <<Service>>
        -JdbcTemplate jdbc
        -MandatoryCollectionService collection
        +create(Input input, actor) Charge
    }
    class ContributionService {
        <<Service>>
        -JdbcTemplate jdbc
        -PaymentOperationService operations
        -TransactionTemplate transaction
        +household(String apartmentCode) Map
        +receive(long campaignId, long apartmentId, PaymentInput input, UUID operationId, actor) Result
    }
    class PaymentOperationService {
        <<Service>>
        -JdbcTemplate jdbc
        +lockForPayment(String key, actor) String
        +requireSessionAccount(String expected, long current)$ void
        +discardUnrecorded(String key) void
        +lookup(UUID key, actor) Result
        +close(UUID key, actor) Result
    }
    class TransactionHistoryService {
        <<Service>>
        -JdbcTemplate jdbc
        +list(Filter filter, page, size) PageResult~PaymentRow~
        +listForHousehold(long householdId, page, size) PageResult~PaymentRow~
        +detail(long id, page, size) Detail
        +receipt(long id) PaymentRow
        +export(Filter filter) CsvDocument
    }
    class ReportingService {
        <<Service>>
        -JdbcTemplate jdbc
        -CampaignService campaigns
        -TransactionHistoryService history
        +dashboard(boolean admin, YearMonth month) Object
        +fees(FeeFilter filter, page, size) FeeReport
        +funds() List~Fund~
        +residency() Residency
        +export(ReportKind kind, FeeFilter filter) CsvDocument
    }
    class CampaignService {
        <<Service>>
    }

    class PaymentInput {
        <<record>>
        +BigDecimal amount
        +String payerName
        +Method method
        +String note
    }
    class Method["PaymentInput.Method"] {
        <<enumeration>>
        CASH
        TRANSFER
    }
    class PaymentAmountDeserializer {
        +deserialize(JsonParser parser, DeserializationContext ctx) BigDecimal
    }
    class JsonDeserializer~BigDecimal~ {
        <<abstract>>
    }

    MandatoryCollectionController --> MandatoryCollectionService
    MandatoryCollectionController --> UtilityChargeService
    ContributionController --> ContributionService
    PaymentOperationController --> PaymentOperationService
    TransactionHistoryController --> TransactionHistoryService
    ReportingController --> ReportingService

    UtilityChargeService --> MandatoryCollectionService
    MandatoryCollectionService --> PaymentOperationService
    ContributionService --> PaymentOperationService
    ReportingService --> CampaignService
    ReportingService --> TransactionHistoryService

    MandatoryCollectionService ..> PaymentInput
    ContributionService ..> PaymentInput
    PaymentInput --> Method
    ContributionController ..> PaymentAmountDeserializer
    ContributionController ..> PaymentOperationService : requireSessionAccount
    MandatoryCollectionController ..> PaymentOperationService : requireSessionAccount
    JsonDeserializer <|-- PaymentAmountDeserializer
```

Mọi lần thu (phí bắt buộc hoặc đóng góp) đều đi qua `PaymentOperationService.lockForPayment` trong cùng giao dịch DB. Mỗi lần thu mang một mã thao tác `UUID`, nên gửi lại cùng mã sẽ không tạo giao dịch trùng. Số tiền dùng `BigDecimal`.

---

## Hình 6. Phân hệ `residentportal` – Cổng cư dân

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#FEFECE','primaryBorderColor':'#A80036','primaryTextColor':'#000000','lineColor':'#A80036','fontFamily':'Arial','fontSize':'14px'}}}%%
classDiagram
    direction TB

    class ResidentPortalController {
        <<Controller>>
        -ResidentPortalService portal
        -AccountService accounts
        +home(actor) Map
        +charges(actor, month, page, size) ChargePage
        +charge(actor, long id) Charge
        +transactions(actor, page, size) PageResult~PaymentRow~
        +campaigns(actor, page, size) PageResult~Map~
        +members(actor, page, size) PageResult~Map~
        +submitMember(actor, MemberInput input) void
        +feedback(actor, page, size) PageResult~Map~
        +submitFeedback(actor, FeedbackInput input) void
        +memberQueue(RequestStatus status, page, size) PageResult~Map~
        +reviewMember(long id, ReviewInput input, actor) void
        +feedbackQueue(RequestStatus status, page, size) PageResult~Map~
        +reviewFeedback(long id, ReviewInput input, actor) void
        +accounts(page, size) PageResult~Map~
        +provision(ProvisionInput input, actor) void
        +lock(long id, LockInput input, actor) void
    }
    class ResidentPortalService {
        <<Service>>
        -JdbcTemplate jdbc
        -AccountService accounts
        -HouseholdService households
        -MandatoryCollectionService charges
        -TransactionHistoryService transactions
        -CampaignService campaigns
        +home(actor) Map
        +charges(actor, YearMonth month, page, size) ChargePage
        +charge(actor, long id) Charge
        +transactions(actor, page, size) PageResult~PaymentRow~
        +campaigns(actor, page, size) PageResult~Map~
        +memberRequests(actor, page, size) PageResult~Map~
        +feedback(actor, page, size) PageResult~Map~
        +submitMember(actor, MemberInput input) void
        +submitFeedback(actor, FeedbackInput input) void
        +memberQueue(RequestStatus status, page, size) PageResult~Map~
        +feedbackQueue(RequestStatus status, page, size) PageResult~Map~
        +reviewMember(long id, Decision decision, actor) void
        +reviewFeedback(long id, Decision decision, actor) void
        +householdAccounts(page, size) PageResult~Map~
        +provision(ProvisionInput input, actor) void
    }

    class AccountService {
        <<Service>>
    }
    class HouseholdService {
        <<Service>>
    }
    class MandatoryCollectionService {
        <<Service>>
    }
    class TransactionHistoryService {
        <<Service>>
    }
    class CampaignService {
        <<Service>>
    }

    class PortalInputs["Kiểu lồng: input"] {
        <<record>>
        MemberInput
        FeedbackInput
        ReviewInput
        ProvisionInput
        LockInput
    }
    class MemberRole {
        <<enumeration>>
        MEMBER
        TENANT
    }
    class Decision {
        <<enumeration>>
        APPROVED
        REJECTED
    }
    class RequestStatus {
        <<enumeration>>
        PENDING
        APPROVED
        REJECTED
    }

    ResidentPortalController --> ResidentPortalService
    ResidentPortalController --> AccountService
    ResidentPortalService --> AccountService : tạo / khóa tài khoản USER
    ResidentPortalService --> HouseholdService : thêm nhân khẩu khi duyệt
    ResidentPortalService --> MandatoryCollectionService : khoản phí của hộ
    ResidentPortalService --> TransactionHistoryService : lịch sử nộp của hộ
    ResidentPortalService --> CampaignService : đợt đóng góp đang mở
    ResidentPortalController ..> PortalInputs
    ResidentPortalService ..> PortalInputs
    PortalInputs ..> MemberRole
    PortalInputs ..> Decision
    ResidentPortalService ..> RequestStatus
```

Mọi phương thức nhận `actor` đều tra hộ gắn với tài khoản USER, nên cư dân chỉ đọc được dữ liệu của hộ mình. Các hàng đợi duyệt (`memberQueue`, `feedbackQueue`) và cấp tài khoản (`provision`, `lock`) dành cho ADMIN.

---

## Hình 7. Phân hệ hạ tầng – `common`, `security`, `config`

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#FEFECE','primaryBorderColor':'#A80036','primaryTextColor':'#000000','lineColor':'#A80036','fontFamily':'Arial','fontSize':'14px'}}}%%
classDiagram
    direction TB

    class SecurityConfig {
        <<Configuration>>
        ~passwordEncoder() PasswordEncoder
        ~authenticationManager(UserDetailsService users, PasswordEncoder encoder) AuthenticationManager
        ~securityContexts() HttpSessionSecurityContextRepository
        ~csrfTokens() HttpSessionCsrfTokenRepository
        ~api(HttpSecurity http, contexts, csrfTokens) SecurityFilterChain
    }
    class AccountSessionFilter {
        -AccountRepository accounts
        #doFilterInternal(request, response, chain) void
    }
    class OncePerRequestFilter {
        <<abstract>>
    }
    class InitialAdminConfig {
        <<Configuration>>
        ~createInitialAdmin(JdbcTemplate jdbc, PasswordEncoder encoder, Environment env) ApplicationRunner
    }

    class SystemStatusController {
        <<Controller>>
        -SystemStatusService status
        +health() HealthResponse
    }
    class SystemStatusService {
        <<Service>>
        -JdbcTemplate jdbc
        +checkDatabase() void
    }

    class ApiException {
        -HttpStatus status
        -String code
        +ApiException(HttpStatus status, String code, String message)
        +status() HttpStatus
        +code() String
    }
    class RuntimeException
    class ApiExceptionHandler {
        <<RestControllerAdvice>>
    }
    class ResponseEntityExceptionHandler {
        <<abstract>>
    }
    class ApiError {
        <<record>>
        +String code
        +String message
        +Map fieldErrors
        +UUID requestId
        +of(String code, String message)$ ApiError
    }
    class PageResult~T~ {
        <<record>>
        +List~T~ items
        +int page
        +int size
        +long total
        +from(Page~T~ page)$ PageResult~T~
        +request(int page, int size)$ Pageable
    }
    class CsvDocument {
        -StringBuilder data
        +row(Object... values) void
        +download(String filename) ResponseEntity~String~
    }

    class AccountRepository {
        <<interface>>
    }
    class AccountPrincipal

    SecurityConfig ..> AccountSessionFilter : tạo
    SecurityConfig ..> ApiError : 401 / 403
    AccountSessionFilter --> AccountRepository
    AccountSessionFilter ..> AccountPrincipal
    OncePerRequestFilter <|-- AccountSessionFilter

    SystemStatusController --> SystemStatusService
    RuntimeException <|-- ApiException
    ResponseEntityExceptionHandler <|-- ApiExceptionHandler
    ApiExceptionHandler ..> ApiException
    ApiExceptionHandler ..> ApiError
    PageResult ..> ApiException
```

Mọi service ném `ApiException` (mã HTTP và mã lỗi nghiệp vụ). `ApiExceptionHandler` chuyển ngoại lệ đó thành `ApiError` để frontend hiển thị thống nhất. `PageResult` là định dạng phân trang chung của mọi API danh sách.
