# Introduction to Caseware Working Papers and Audit

(v1.0 12/12/2023)

Caseware의 제품 Working Papers(이하, 'CWP')는 감사조서 관리 플랫폼입니다. 학습 목표는 감사 절차와 CWP를 활용한 감사 조서 관리 방법을 이해하는 것입니다. 감사조서 관리는 결국 Audit에 대한 개념적 그리고 실무적 이해가 동반되어야 합니다.

RSM의 템플릿을 중심으로 설명하겠습니다. 모델은 Innotive 2022년 감사업무입니다.

## 설치와 버전 관리

업무용 컴퓨터에는 CWP가 설치되어 있습니다. 설치 방법을 따로 설명하지 않습니다.

CWP는 Firm의 정책에 따라 적절한 버전으로 관리하여야 합니다. 예를 들어, Sep 6, 2023에 CWP 2022로 업데이트 요청 메일이 왔습니다. 인스트럭션에 따라 업데이트를 진행할 수 있습니다.

![그림](/images/caseware/1-caseware_access.png)  
\[그림]

현재 내 컴퓨터에 설치된 CWP 버전은 CWP의 Help에서 확인할 수 있습니다.

## 시작

### CWP Launch

CWP는 바탕화면에서 Short-cut을 클릭하거나, Windows의 apps에서 선택하여 시작할 수 있습니다.

![Alt text](/images/caseware/1-caseware_access.png)  
\[그림]

CWP의 시작 화면은 다음과 같습니다. 시작 인터페이스에서 File 탭만 제공하며, App을 시작하면 Open 메뉴로 시작합니다.

![Alt text](/images/caseware/4-CWP-main-page.png)  
\[그림]

### File Tab

File Tab은 Working Papers에 접근할 수 있는 여러 기능을 제공합니다. 이하 File Tab의 업무용 기능을 간략하게 설명하겠습니다. 구체적인 내용은 해당 항목에서 자세하게 다루겠습니다.

>CWP에서 File(파일)은 일반적으로 Working Papers file을 의미합니다. 업무(보고서 발행 또는 용역 제공) 단위로 생성하며 Engagement, Project로 이해해도 좋습니다. 이하, File과 파일을 CWP의 맥락에서 구분없이 사용하겠습니다.

- New: 새로운 파일을 생성할 수 있습니다. 새 파일은 Blank로 시작하거나, Template 혹은 기존 파일로 생성할 수도 있습니다.
- Open(default): 최근 작업 파일, 로컬 컴퓨터 또는 Cloud와 SmartSync Server에 보관된 파일을 열 수 있습니다.
- Sign In/Out: CWP에서는 File에서 여러 스텝이 공동 작업을 합니다. File 탭의 Sign In/Out이나 Document 탭의 Check In/Out은 공동 작업 환경에서 중복 작업이나 충돌을 막기 위해 제공하는 기능입니다.
- Copy Components: 전체 File이 아닌 Components(예: Documents, Groups etc.)를 다른 File로 복사하는 기능입니다.
- Tracker: Tracker를 시작합니다. Tracker는 조직의 모든 File을 한 곳에서 관리할 수 있는 애플리케이션입니다.
- Rename File: 파일 명을 변경할 수 있습니다.
- Template: Template에서 File을 생성할 수 있습니다. 다음 그림에서와 같이 RSM Audit을 사용하면, Firm의 표준 File을 사용할 수 있어 Engagement 세팅 이나 기타 셋업 시간을 크게 절약할 수 있습니다.

    ![Alt text](/images/caseware/5-template-rsm-audit.png)  
    \[그림]

## File 생성

File은 위에서 설명한 바와 같이 Blank로 시작하거나, Template 혹은 기존 File을 기초로 생성할 수 있습니다.

실무적으로, Blank로 시작하는 경우는 없을 것입니다. 또한, Template에서 File을 생성하는 경우 역시 많지 않을 것입니다. 대부분의 Recurring Engagement는 직전기 File에서 업무를 시작할 것이며, 새로 수임한 고객의 업무의 경우에도 유사 업종의 File을 기초로 업무 File을 생성하게 됩니다.

따라서, 여기서는 Existing file에서 새로운 파일을 생성하는 방법을 설명하겠습니다. Blank 혹은 Template를 사용할 경우 Caseware의 기술문서를 참고해주시기 바랍니다.

### 기존 File에서 새로운 File 생성

File 메뉴에서 해당 작업을 수행할 수 있습니다.

1. 리본 메뉴에서 File | New 를 클릭합니다.

    ![Alt text](/images/caseware/6-1-create-a-new-file.png)  
    \[그림]

2. 새 파일명을 입력합니다.

    ![Alt text](/images/caseware/6-2-create-a-new-file.png)  
    \[그림]

3. 파일을 보관할 폴더를 선택합니다. 초기경로는 C:\Program Files (x86)\Caseware\Data\ 입니다.

    ![Alt text](/images/caseware/6-3-create-a-new-file.png)  
    \[그림]

4. Based on 아래 Existing File...을 선택하고, 아래에 있는 Create file을 클릭합니다.

    ![Alt text](/images/caseware/6-4-create-a-new-file.png)  
    \[그림]

5. 기존 파일을 선택합니다. 우리는 Innotive의 2022년 File을 선택하여 Open합니다. 필요한 경우 체크박스를 클릭하여 Accounting data와 entity structure 정보를 포함할 수 있습니다.

    ![Alt text](/images/caseware/6-5-create-a-new-file.png)  
    \[그림]

6. 파일이 생성되며 Engagement Profile Selector가 팝업합니다. General을 선택합니다. Profile을 선택하지 않을수도 있습니다.

    ![Alt text](/images/caseware/6-6-create-a-new-file.png)  
    \[그림]

7. Engagement Properties 메뉴가 열립니다. 사업연도 개시일과 종료일을 설정합니다.

    ![Alt text](/images/caseware/6-7-create-a-new-file.png)  
    \[그림]

8. 다음으로 Cloud 연결 설정을 수행합니다.

    ![Alt text](/images/caseware/6-8-cloud-connection.png)
    \[그림]

9. Name/ Adress section 들어 가셔서 Cloud entity를 검색한 후 OK를 클릭합니다. 이 작업을 수행하여 Cloud와 연결할 수 있습니다.

    ![Alt text](/images/caseware/6-9-cloud-connection.png)
    \[그림]

    > Cloud 파일은 Full Access가 있는 오피스 대표계정(sjhwang@ckpcpas.com)으로 로그인하여 삭제할 수 있습니다. 
    >
    > 구체적인 삭제 방법은 다음 [링크](/images/caseware/caseware-cloud-document-delete.pdf)를 참고해주시기 바랍니다. 

10. 생성된 File를 확인할 수 있습니다.

### SmartSync

## Working Papers

생성된 File을 클릭하면, 다음과 같은 CWP File의 전체 인터페이스를 확인할 수 있습니다. 우리가 사용하는 인터페이스는 RSM의 Template를 기반으로 생성된 File입니다.

  ![Alt text](/images/caseware/7-file-interface.png)  
  \[그림]

### 메뉴바와 툴바

#### 리본 메뉴

CWP의 인터페이스 상단에는 리본 메뉴가 있습니다. 각각의 기능은 CWP의 기술문서 [Ribbon](https://documentation.caseware.com/2020/WorkingPapers/en/Content/Setup/Environments-Configuration/Interface/Ribbon.htm)을 참고해주세요.

#### Navigation Toolbar

리본 메뉴의 하단에는 Navigation Toolbar가 있습니다. Document Manager, Issues Pane 등의 화면을 열 수 있습니다.

### Overview

File의 Digital Dashboard에는 세 가지 텝이 생성됩니다. Digital Dashboard의 각각의 항목은 관련 조서를 매핑하고 있습니다. 조서는 각각의 절차에 매핑되어 있습니다.

![Alt text](/images/caseware/8-4-mapping-example.png)  
\[그림]

- Engagement Setup: 업무를 셋업하는 단계입니다. 셋업 단계에서는 다음 작업을 수행합니다. 모든 필요한 절차를 수행한 후 Begin Engagement Work를 클릭하면 Document Manager가 열립니다.
  - Engagement Properties입력.
  - Optimiser 작성.
  - Trial Balance(시산표) 입력·리뷰. 엑셀 또는 회계 소프트웨어의 Export로 입력할 수 있습니다.
  - Mapping: 입력된 시산표상 고객의 계정과목 Working Papers의 표준 계정으로 매핑. 매핑 결과는 Audit Workflow의 리드시트 등 Automatic document의 생성에 활용됩니다.

  ![Alt text](/images/caseware/8-1-digital-dashboard-engagementSetup.png)  
  \[그림]

- Audit Workflow: 계획 단계에서 종료 단계까지 감사절차를 흐름에 따라 열거하고 있습니다. 각각의 항목은 RSM의 템플릿에 따라 사전에 준비된 항목이며, GAAS의 요구사항을 반영하고 있습니다.

  ![Alt text](/images/caseware/8-2-digital-dashboard-AuditWorkflow.png)  
  \[그림]

  단계별 절차는 다음 구분에 따라 각각 다른 색으로 표시됩니다. 회색으로 표시된 부분은 관련 Working Paper가 매핑되어 있지 않습니다. RSM 템플릿은 모든 Procedures가 매핑되어 있으나, 개별 Engagement의 상황에 따라 적용이 필요없는 절차 관련 조서는 매핑되지 않을 수 있습니다.

    ![Alt text](/images/caseware/8-2-1-digital-dashboard-AuditWorkflow-completionStatusLegend.png)  
    \[그림]

- Responding to Risks: Audit Workflow 중 입증 절차를 별도 탭으로 분리하였습니다. Audit Workflow의 하위 텝으로 볼 수 있으며, 입증감사절차 관련 일반 절차와 BS/PL 각각의 입증 대상 계정과목을 다루고 있습니다.

  ![Alt text](/images/caseware/8-3-digital-dashboard-respondingToRisks.png)  
  \[그림]

### Document Manager

업무팀은 Digital Dashboard뿐 아니라, Document Manager(이하 'DM')로 Working Paper를 관리할 수 있습니다.

> Digital Dashboard vs Document Manager
>
> Digital Dashboard와 DM으로 File에 포함된 조서를 서로 다른 관점에서 관리할 수 있습니다.
>
> 1. DM은 업무에 추가된 조서만 보여주고 있습니다. Digital Dashboard는 반면 RSM 템플릿의 모든 절차를 보여주고 있습니다.
> 2. DM은 조서의 사인오프 정보를 확인할 수 있습니다. Digital Dashboard에서는 사인오프 상태에 기반하여 절차의 진행 상황을 보여줍니다.

#### DM Launch

DM은 Navigation Tool Bar의 Document 버튼을 클릭하거나, **Digital Dashboard-Engagement Setup-Begin Engagement Work**로 시작 할 수 있습니다.

![Alt text](/images/caseware/9-DM-launch.png)  
\[그림]

#### 인터페이스

DM을 시작하면 다음과 같은 인터페이스를 확인할 수 있습니다. RSM의 템플릿은 감사의 진행 단계에 따라 조서번호를 1000-9000까지 인덱싱합니다. 업무팀은 조서 번호로 감사 진행 단계를 확인할 수 있습니다.

- 1000: 계획(Planning)
- 2000-3000: 위험평가(Risk Assessment)
- 4000-8000: 입증감사절차(Responding to Risks and Financial Reporting)
- 9000: 종료(Completion)

![Alt text](/images/caseware/10-DM-interface.png)  
\[그림]

### Document

CWP의 파일에는 다음과 같이 다양한 형식의 documents를 추가할 수 있습니다.

![Alt text](/images/caseware/11-document-types.png)  
\[그림]

실무적으로 감사조서는 범용 프로그램(Excel, Word)으로 작성된 조서, 서면(종이)조서 또는 서면조서를 스캔한 이미지인 전산조서가 있습니다. CWP에서는 이를 포함한 여러 종류의 documents를 제공하며, 크게 document의 속성에 따라 네 가지로 분류할 수 있습니다.

- **Automatic document properties**: CWP에 입력된 정보로 자동생성되는 문서의 속성입니다. 우리의 경우 Engagement Setup 단계에서 입력한 TB, 매핑에 따라 생성되는 계정별 LEAD가 Automatic document입니다. Document Manager의 파일 아이콘에 기어 마크가 있습니다.

    ![Alt text](/images/caseware/12-document-types-automatic-document.png)  
    \[그림] Automatic document 예시 - Cash LEAD

- **CaseView document properties**: CaseView 문서의 속성입니다. RSM Template에서 제공하는 Audit Program이 CaseView document입니다. 파일 아이콘에 C라고 표시되어 있습니다.

    ![Alt text](/images/caseware/13-document-types-caseview-document.png)  
    \[그림]

- **Manual, link, placeholder, Word and Excel properties**: RSM Template를 사용하는 환경에서 Automatic document와 CaseView document는 실무적으로 추가하거나 생성하는 경우가 거의 없습니다. 우리는 본 속성을 사용하는 document로 Manual 문서를 인덱싱하거나, 범용 프로그램으로 작성한 문서(Word, Excel) 혹은 사진, 스캔된 문서 등 이미지를 연결(link)할 수 있습니다. Placeholder 기능은 추후 연결할 document를 우선 생성할 때 사용합니다. 구체적인 사용방법은 따로 설명하겠습니다.

    ![Alt text](/images/caseware/14-document-types-new-document-link.png)  
    \[그림]

- **PPC content**: PPC는 상용 레퍼런스입니다. 사용하지 않습니다.

### 일반사항

DeAngelo(1981)가 정의한 바에 따르면, 감사 품질(Audit Quality)은 감사인이 고객의 재무제표에서 왜곡표시를 적발할 가능성과 적발된 왜곡표시를 보고할 가능성의 결합 확률입니다. 첫번째 **적발 가능성**은 감사인의 역량(competency)에 의해 결정되며, 두번째 **보고 가능성**은 감사인의 독립성에 의해 결정됩니다.

>The audit quality is the probability that the auditor will discover and report irregularities in the client's
accounting system. The probability of finding material misstatement the auditor depends on the quality of the
auditor's understanding (competency) while reporting misstatements depends on auditor independence(DeAngelo 1981).

감사인의 역량과 독립성은 일반적으로 Trade-off의 관계에 있습니다. 감사인의 역량은 해당 업체와 산업에서의 오랜 경험과 지식, 그리고 경영진과의 친밀도에서 성숙하게 됩니다. 그렇게 역량은 독립성에 부정적 영향을 주며 축적됩니다. 따라서, 외부감사 제도는 외부감사인의 독립성을 강제하는 다음 예시를 포함한 장치를 설계하고 있습니다.

- 감사대상 회사와의 재무적 이해관계, 고용관계 등 제한
- 일정 기간 계속감사를 수행한 Partner에게 강제로 cooling-off 기간을 요구

감사품질은 감사인의 역량과 독립성이 균형을 이룰 때 극대화됩니다. 일반적으로 역량은 경력에 비례하여, 독립성·전문가적 의구심은 경력에 반비례합니다. 경력있는 감사인으로만 구성된 감사팀이 최적의 감사품질을 산출해내지 못하는 이유입니다. 감사팀원이 '모르겠다. 알 수 없다'라고 인지하는 것은 감사팀 기능의 일부입니다. 이에 대하여 감사팀의 책임자를 포함한 감사팀원에게 자문을 얻거나, 회사의 담당자에게 질문할 수 있어야 합니다. 이를 주저하는 것은 감사품질에 도움이 되지 않습니다.

### GAAS

[AU-C](https://us.aicpa.org/research/standards/auditattest/clarifiedsas), [PCAOB](https://pcaobus.org/oversight/standards/auditing-standards), [ISA](https://eis.international-standards.org/) 등 일반적으로 인정된 감사기준(Generally Accepted Auditing Standards, GAAS)은 세부 기준에서는 차이가 있지만, 개념적으로 DeAngelo(1981)의 Audit Quality Framework를 벗어나지 않습니다.

GAAS는 감사위험을 다음과 같이 정의합니다.

>재무제표가 중요하게 왜곡표시되어 있을 경우에 감사인이 부적합한 감사의견을 표명할 위험. 감사위험은 중요왜곡표시위험과 적발위험의 함수이다. (ISA 200.13(c))  
>Audit risk. The risk that the auditor expresses an inappropriate audit opinion when the financial statements are materially misstated. Audit risk is a function of the risks of material misstatement and detection risk. (AU-C 200.13)

GAAS의 정의는 다음과 같이 도식화됩니다. 중요왜곡표시위험은 다시 고유위험과 통제위험으로 구성됩니다.

>Audit Risk = Risks of material misstatement x Detection Risk  
>Audit Risk = (Inherent Risk x Control Risk) x Detection Risk

감사 업무팀은 우선 고유위험과 통제위험을 평가하여, 수용가능한 감사위험에 도달할 수 있는 적발위험 수준을 결정하게 됩니다. 다음으로, 적발위험 수준을 유지하기 위하여 감사절차의 성격·범위·시기를 결정하게됩니다. 설계된 감사절차에 따라 충분하고 적합한 감사증거를 입수하는 것이 위험에 대한 대응 절차 혹은 입증감사절차입니다.

>**감사의 한계**
>
>감사(audit)에는 다음의 원인에 따른 고유한계가 존재합니다. 감사에 고유한계가 존재한다는 점, 그리고 대부분의 감사증거가 설득적 증거이지 결정적 증거가 아니라는 점에서 감사위험은 완전히 제거할 수 없습니다.
>
>- 재무보고의 성격
>- 감사절차의 성격
>- 합리적인 시간 내에 합리적인 비용으로 감사가 수행될 필요성

이러한 감사업무의 흐름은 이하 설명할 RSM Template의 Audit Program에 충실하게 반영되어 있습니다.

### 일반 요구사항

GAAS는 감사인의 전반적인 목적을 달성하기 위하여 다음을 요구합니다.

1. **재무제표감사와 관련된 윤리적 요구사항** Ethical Requirements Relating to an Audit of Financial Statements

    감사인은 법과 전문가 기준의 독립성 요구사항을 준수하여야 합니다.

2. **전문가적 의구심** Professional Skepticism

    재무제표가 중요하게 왜곡표시되게 할 수 있는 상황이 존재할 수 있다는 마음가짐을 유지하는 것입니다. 예를 들어, 다음과 같은 상황에 전문가적 의구심을 유지하여야 합니다.

    - 기존 감사증거와 상반된 감사증거의 입수
    - 감사증거의 신뢰성에 의문을 갖게 하는 정보
    - 부정의 존재가능성을 나타내는 것일 수 있는 상황
    - 감사기준의 요구사항을 넘어서는 추가절차 필요성을 시사하는 정보

3. **전문가적 판단** Professional Judgment

    감사인의 전문성은 감사업무의 수행 시 다음의 판단에 필요한 사실과 상황에 관한 지식과 경험에서 찾을 수 있습니다. 감사의견을 도출하기 까지 많은 문제는 계량화된 기준 또는 이분법적 기준이 없는 경우가 있습니다. 즉, 사실과 상황에 대해 해석의 여지가 있는 문제가 많으며, 이는 궁극적으로 Engagement Partner의 판단과 결정에 따르게 됩니다. 업무팀원은 본인의 판단과 결정을 업무 조서(working paper)에 충실하게 문서화하여야 하며, 감사업무팀의 ICA, Manager에게 자문을 구하는 등 충분하게 커뮤니케이션할 필요가 있습니다.

    - 윤리적 요구사항 및 감사기준의 해석
    - 감사의 전 과정에 걸쳐 요구되는 정보에 근거한 의사결정

4. **충분하고 적합한 감사증거와 감사위험** Sufficient Appropriate Audit Evidence and Audit Risk

    감사증거를 통해 감사인은 감사위험을 수용가능한 낮은 수준으로 감소시키고 감사의견의 근거가 되는 합리적 근거를 도출할 수 있어야합니다. 충분성과 적합성은 전문가적 판단의 영역입니다. 따라서 업무팀은 감사절차로 입수한 감사증거의 충분성과 적합성에 대한 본인의 판단을 감사조서에 충실하게 문서화하고, 필요한 경우 감사업무팀 내부의 자문을 얻어야합니다.

5. **감사기준에 따른 감사의 수행** Conduct of an Audit in Accordance With GAAS

    업무팀은 감사업무의 행위기준을 준수하여야합니다. RSM Template에서 제공되는 Audit Program은 감사인이 감사기준에 따라 감사업무를 수행할 수 있도록 도움을 줍니다.

#### 경영진주장

경영진주장(Management Assertions)은 재무제표 작성자가 재무제표를 작성할 때 명시적 또는 암묵적으로 가정하는 사항입니다. GAAS는 경영진주장을 다음과 같이 구분합니다.

- Existence or Occurrence(EO) 실재성과 발생사실: 자산부채가 기준일에 Entity에 존재하고, 기록된 거래는 기간 중 발생함

    >Assertions about existence or occurrence address whether assets or liabilities of the entity exist at a given date and whether recorded transactions have occurred during a given period.

- Completeness(C) 완전성: 재무제표에 표시되어야 할 모든 거래와 계정 잔액은 완전하게 포함되어 있음

    >Assertions about completeness address whether all transactions and accounts that should be presented in the financial statements are so included.

- Rights and Obligations(RO) 권리와 의무: Entity는 기록된 자산에 대한 권리가 있으며, 부채에 대한 의무가 있음

    >Assertions about rights and obligations address whether assets are the rights of the entity and liabilities are the obligations of the entity at a given date.

- Valuation or Allocation(VA) 평가와 배분: 자산, 부채, 자본, 수익, 비용의 구성요소가 적합한 금액으로 재무제표에 계상되어 있음

    >Assertions about valuation or allocation address whether asset, liability, equity, revenue, and expense components have been included in the financial statements at appropriate amounts.

- Presentation and Disclosure(PD) 표시와 공시: 재무제표의 특정요소가 적합하게 분류, 기술, 공시되어 있음

    >Assertions about presentation and disclosure address whether particular components of the financial statements are properly classified, described, and disclosed.

경영진주장에 대한 이해를 돕기 위하여 다음 BS/PL를 예로 들겠습니다.

- Current YearEnd

    |자산|부채|
    |-|-|
    |현금 100|외상금(B) 100|
    |예금(Bank) 100||
    |미수금(A) 100|이익잉여금 100|

    |비용|수익|
    |-|-|
    |밥값 100|용역매출 200|
    |순이익 100||

- Prior YearEnd

    |자산|부채|
    |-|-|
    |현금 100||

감사인은 위 재무제표에 기록된 내용에서 경영진주장을 식별하게 됩니다. 이에 적합한 감사 절차를 수행하게 됩니다.

|경영진주장|감사절차|감사증거|
|-|-|-|
|(EO/RO) 내 주머니에 100원이 들어있다|작성기준일에 주머니에 있는 100원을 보여달라|주머니에서 꺼낸 100원 확인|
|(EO) 내 계좌에는 100원이 들어있다|은행조회서를 보내 확인하게 해달라|Bank Confirmation|
|(RO) 내 계좌에 있는 돈 100원은 내가 인출하여 사용할 수 있다.|은행조회서를 보내 확인하게 해달라|Bank Confirmation|
|(EO/RO) 나는 A에 100원 받을 돈이 있다|A에게 조회서를 보내하여 확인하게 해달라|AR Confirmation|
|(VA) A는 100원을 갚을 것이다|A의 신용도와 재산 상태를 확인하고 싶다|A의 Credit Report 등|
|(C/VA) 나는 B에 밥을 사먹었고, 100원만 갚으면 된다|B에게 조회서를 보내어 확인하게 해달라|AP Confirmation|
|(C) 나는 은행에 빚이 없다|은행조회서를 보내 확인하게 해달라|Bank Confirmation|

### GAAP

업무팀이 일반적으로 접하게 되는 재무제표는 US GAAP 또는 IFRS로 작성됩니다. 두 기준은 과거 Convergence 프로젝트로 인해 많은 부분 일치하고 있으나, 무시할 수 없는 차이가 존재합니다.

그러나, 개념적으로 현대 회계기준은 Balance Sheet 중심 보고를 채택하고 있습니다. 두 기간의 BS의 차이인 순자산 변동은 소유주와의 거래, 포괄손익으로 분류하며, 포괄손익은 다시 경영자의 성과인 당기손익과 그 외의 포괄손익 변동으로 분류합니다. 재무제표 작성자가 GAAP에 따라 BS의 계정과목을 정확히 기록하여야합니다. 감사인의 업무는 따라서 BS 계정과목에 대한 경영자 주장(Management Assertions)에 집중되어 있습니다.

## Audit Procedures

이하, CWP에서 단계별 감사업무를 설명합니다.

## Audit Procedures (1) Setup

Setup 단계에서는 Optimizer Checklist를 작성하여, 작성내용과 TOptimizer Confirmation을 실행합니다. 이 절차로 업무팀은 RSM Template를 고객-업무의 상황에 맞게 최적화됩니다. 본 항목에서 개별 계정과목에서 Audit Program을 Optimizing하는 Tailoring Questions에 대해서도 설명하겠습니다.

### Setup

#### 0100 Optimizer Checklist

Optimizer Checklist는 다음 기본 질문으로 구성되어있습니다(2023년 9월 기준). 답변에 따라 새로운 질문이 추가될 수 있습니다. 각각의 질문에 따라 GAAS에서 요구하는 절차가 추가·삭제될 수 있습니다.

1. General Profile의 사용이 이 업무에 적합한가?
2. 어떤 감사 기준에 따라 업무를 수행하는가? (ISA, US GAAS)
3. RSM Canada의 Engagement인가?
4. 적용 회계기준은 무엇인가? (IFRS, US GAAP 등)
5. 회사가 주권 혹은 채권을 공개적으로 거래하거나, 공개 기업의 자회사인가?
6. Initial Audit인가?
7. 회사의 감사 대상 재무제표는 연결 혹은 결합 재무제표인가?
8. 이 업무는 우리가 그룹 감사인인 Group 감사업무인가?
9. 대상 회계기간 중 사업 결합(business combination)이 있었거나, 예정인가?
10. 지배기구(those charged with governance) 모두가 기업의 경영에 참여하는가?
11. 회사에 내부감사(internal audit) 기능이 존재하는가?
12. 회사는 서비스조직(Service Organization, 이용자기업의 재무보고 관련 정보시스템의 일부를 구성하는 서비스를 이용자기업에게 제공하는 제3자 조직 (또는 제3자 조직의 사업부문))을 활용하는가?
13. 회사는 확정급여형 퇴직연금을 도입하였는가?
14. 경영진은 계속기업가정 하에서 재무제표를 작성할 의도가 있는가?
15. 외화 거래나 잔액이 있는가?

#### 0110 Optimizer Confirmation

Optimizer Confirmation은 TB에 입력된 값, Optimizer Checklist에서 답변한 사항에 따라 RSM Template에 포함된 전체 Audit Program 중 불필요한 항목을 삭제하는 방식으로 업무를 최적화합니다.

다음은 Optimizer Confirmation 예시입니다. 표시된**Proceed With Deletion**을 클릭하면 Optimizer에서 답변에 따라 불필요하다 판단한 Audit Program을 삭제합니다.

![Alt text](/images/caseware/15-optimizer-confirmation-report.png)

#### Tailoring Questions

개별 Audit Program은 Optimizer에 의해 구동되는 Tailoring Questions로 다시 최적화됩니다. 예를 들어, 5000 Cash and Cash Equivalent Audit Program은 다음 세 가지 Tailoring Questions에 대한 답변으로 시작합니다.

![Alt text](/images/caseware/16-optimizer-tailoring-questions.png)

Tailoring Questions에 대한 답변에 따라 Audit Program에 삭제된 항목을 확인할 수 있습니다.

![Alt text](/images/caseware/17-optimizer-tailoring-questions-procedure-deleted.png)

업무팀의 계정 담당자는 회사에 대한 이해를 바탕으로 담당 계정의 Tailoring Question에 답변하여 Engagement에 특정한 Work Papers File을 준비할 수 있습니다. 매니저는 삭제된 Audit Program 항목을 리뷰하여 필요한 경우 Audit Program의 해당 항목을 복원할 수 있습니다.

## References

다음 자료를 참고하여 CWP에 대해 더 잘 이해하시길 바랍니다. CWP에서 Help를 클릭하면 아래 2번으로 redirect됩니다.

1. [Caseware - Working Papers](https://www.caseware.com/us/products/working-papers/)  
    케이스웨어 제품소개 페이지입니다.
2. [CaseWare Support - Working Papers 2020](https://documentation.caseware.com/2020/WorkingPapers/en/Content/Home.htm)  
    케이스웨어 Working Papers 2023의 Documentation 페이지입니다. 위의 설명은 대부분 링크의 기술 문서를 참조하여 작성하였습니다.
3. [RSM Learning - Caseware (Log-in 필요)](https://rsmus.csod.com/ui/lms-learner-search/search?pageNumber=1&query=caseware)  
    RSM의 교육 페이지입니다. Caseware 관련 여러 교육 자료를 제공하고 있습니다.
